/**
 * Check `dependencies` (DEP-1, DEP-2): approve additions and deliberate spec changes.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { showFile, trackedFiles } from "./lib/git.mjs";
import { readJson } from "./lib/config.mjs";
import { isIsoDate } from "./lib/exceptions.mjs";
import { createResult } from "./result.mjs";

const SECTIONS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];
const REQUIRED_FIELDS = ["name", "reason", "approvedBy", "date"];
const NON_REGISTRY_SPEC = /^(?:(?:file|link|git(?:\+[^:]+)?|github|gitlab|bitbucket|https?|ssh):|\.{1,2}[\\/]|[\\/]|[a-z]:[\\/]|[^/@:\s]+\/[^/\s]+)/i;
const TARBALL_SPEC = /\.(?:tgz|tar\.gz|tar)$/i;
const REGISTRY_NAME = /^(?:@[\w.-]+\/)?[a-z\d][\w.-]*$/i;

/** @typedef {{ name: string, section: string, spec: string }} Declaration */
/** @typedef {{ name: string, reason: string, approvedBy: string, date: string, section?: string, spec?: string, registry?: false }} Approval */
/** @typedef {Declaration & { manifest: string, exact: boolean }} DependencyChange */

/**
 * Reads all declarations, retaining the manifest section and original npm spec.
 * @param {string | null} text package.json content
 * @returns {Declaration[]}
 */
function declarations(text) {
  const manifest = text ? JSON.parse(text) : {};
  return SECTIONS.flatMap((section) => Object.entries(manifest[section] ?? {}).map(([name, spec]) => ({ name, section, spec })));
}

/**
 * Collects dependency names declared in a package.json text.
 * @param {string | null} text package.json content (null when absent)
 * @returns {Set<string>}
 */
export function dependencyNames(text) {
  return new Set(declarations(text).map(({ name }) => name));
}

/**
 * Lists dependencies present in HEAD manifests and missing from the base manifests.
 * @param {string} cwd repository root
 * @param {string} base base ref
 * @returns {{ name: string, manifest: string }[]}
 */
export function addedDependencies(cwd, base) {
  return packageManifests(cwd).flatMap((manifest) => {
    const before = dependencyNames(showFile(base, manifest, cwd));
    const after = dependencyNames(fs.readFileSync(path.join(cwd, manifest), "utf8"));
    return [...after].filter((name) => !before.has(name)).map((name) => ({ name, manifest }));
  });
}

/**
 * Lists tracked package manifests that still exist in the working tree.
 * @param {string} cwd repository root
 * @returns {string[]}
 */
function packageManifests(cwd) {
  return trackedFiles(cwd, ["package.json", "**/package.json"])
    .filter((file) => !file.split("/").includes("node_modules") && fs.existsSync(path.join(cwd, file)));
}

/**
 * Returns a key that distinguishes name-only approvals from exact approvals.
 * @param {{ name: string, section?: string, spec?: string }} entry package identity
 * @returns {string}
 */
function approvalKey({ name, section, spec }) {
  return JSON.stringify([name, section, spec]);
}

/**
 * Lists new or changed declarations, ignoring removals.
 * @param {string} cwd repository root
 * @param {string} base base ref
 * @returns {DependencyChange[]}
 */
function changedDeclarations(cwd, base) {
  return packageManifests(cwd).flatMap((manifest) => {
    const before = declarations(showFile(base, manifest, cwd));
    const specs = new Set(before.map(approvalKey));
    const names = new Set(before.map(({ name }) => name));
    return declarations(fs.readFileSync(path.join(cwd, manifest), "utf8"))
      .filter((entry) => !specs.has(approvalKey(entry)))
      .map((entry) => ({ ...entry, manifest, exact: names.has(entry.name) || isNonRegistry(entry.spec) }));
  });
}

/**
 * Describes malformed approval metadata.
 * @param {Approval} entry review record
 * @returns {string | undefined}
 */
function invalidApproval(entry) {
  const missing = REQUIRED_FIELDS.filter((field) => typeof entry?.[field] !== "string" || !entry[field].trim());
  if (missing.length > 0) return `is missing: ${missing.join(", ")}`;
  if (!isIsoDate(entry.date)) return "needs a valid date (YYYY-MM-DD)";
  if (entry.section !== undefined || entry.spec !== undefined || entry.registry !== undefined) {
    if (!SECTIONS.includes(entry.section) || typeof entry.spec !== "string" || !entry.spec.trim()) return "needs section and spec together";
    if (entry.registry !== undefined && entry.registry !== false) return "accepts only registry: false for a private registry";
  }
  return undefined;
}

/**
 * Validates approvals and indexes each distinct scope.
 * @param {{ dependencies?: Approval[] }} approvals parsed approvals file
 * @param {string[]} errors collector for malformed entries
 * @returns {Map<string, Approval>}
 */
export function indexApprovals(approvals, errors) {
  const index = new Map();
  for (const entry of approvals.dependencies ?? []) {
    const invalid = invalidApproval(entry);
    if (invalid) errors.push(`Approval for '${entry?.name ?? "?"}' ${invalid}.`);
    else index.set(approvalKey(entry), entry);
  }
  return index;
}

/**
 * True when the package exists on the npm registry (guards against hallucinated names).
 * @param {string} name package name
 * @returns {boolean}
 */
export function existsOnRegistry(name) {
  if (!REGISTRY_NAME.test(name)) return false;
  const args = ["view", "--", name, "name"];
  const bundledNpm = path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
  const useBundled = process.platform === "win32" && fs.existsSync(bundledNpm);
  try {
    const output = execFileSync(useBundled ? process.execPath : "npm", useBundled ? [bundledNpm, ...args] : args, {
      encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30_000,
    });
    return Boolean(output.trim());
  } catch {
    return false;
  }
}

/**
 * Identifies Git, URL, and local specs that require exact approval and omit npm lookup.
 * @param {string} spec dependency spec
 * @returns {boolean}
 */
function isNonRegistry(spec) {
  return NON_REGISTRY_SPEC.test(spec) || TARBALL_SPEC.test(spec);
}

/**
 * Resolves the name to verify for registry specs, including npm aliases.
 * @param {Declaration} declaration manifest declaration
 * @param {Approval} approval matching review record
 * @returns {string | undefined}
 */
function registryName({ name, spec }, approval) {
  if (approval.registry === false || spec.startsWith("workspace:") || isNonRegistry(spec)) return undefined;
  return /^npm:((?:@[^/]+\/)?[^@]+)(?:@.*)?$/.exec(spec)?.[1] ?? name;
}

/**
 * Finds the approval that applies to a dependency declaration.
 * @param {DependencyChange} change new or changed declaration
 * @param {Map<string, Approval>} approvals indexed approval records
 * @returns {Approval | undefined}
 */
function matchingApproval(change, approvals) {
  return approvals.get(approvalKey(change)) ?? (change.exact ? undefined : approvals.get(approvalKey({ name: change.name })));
}

/**
 * Reports missing approval metadata for a declaration.
 * @param {DependencyChange} change new or changed declaration
 * @param {string} approvalsFile review record location
 * @returns {string}
 */
function missingApproval({ name, spec, section, manifest, exact }, approvalsFile) {
  const fields = exact ? "name, section, spec, reason, approvedBy and date" : "name, reason, approvedBy and date";
  return `Dependency '${name}' (${spec}) in ${manifest} ${section} is not approved. Add it to ${approvalsFile} with ${fields}.`;
}

/**
 * Runs the dependencies check.
 * @param {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG, verifyRegistry?: boolean }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkDependencies({ cwd, base, config, verifyRegistry = false }) {
  const result = createResult("dependencies");
  const approvals = indexApprovals(readJson(path.join(cwd, config.dependencies.approvalsFile), {}), result.errors);
  const changes = changedDeclarations(cwd, base);
  const verified = new Map();
  for (const change of changes) {
    const approval = matchingApproval(change, approvals);
    if (!approval) {
      result.errors.push(missingApproval(change, config.dependencies.approvalsFile));
      continue;
    }
    const registry = verifyRegistry ? registryName(change, approval) : undefined;
    if (!registry) continue;
    if (!verified.has(registry)) verified.set(registry, existsOnRegistry(registry));
    if (!verified.get(registry)) result.errors.push(`Dependency '${registry}' was not found on the npm registry: possible hallucinated or typo-squatted name.`);
  }
  result.notes.push(changes.length === 0 ? "No new or changed dependencies." : `${changes.length} new or changed dependency declaration(s) checked.`);
  return result;
}

/**
 * Writes an approvals file listing every current dependency as baseline (first adoption).
 * @param {string} cwd repository root
 * @param {typeof import("./lib/config.mjs").DEFAULT_CONFIG} config
 * @returns {string} path written
 */
export function writeBaselineApprovals(cwd, config) {
  const entries = packageManifests(cwd).flatMap((manifest) => declarations(fs.readFileSync(path.join(cwd, manifest), "utf8")));
  const scopes = new Map(entries.map(({ name, section, spec }) => {
    const scope = isNonRegistry(spec) ? { name, section, spec } : { name };
    return [approvalKey(scope), scope];
  }));
  const date = new Date().toISOString().slice(0, 10);
  const dependencies = [...scopes.keys()].sort().map((key) => ({ ...scopes.get(key), reason: "baseline at framework adoption", approvedBy: "baseline", date }));
  const target = path.join(cwd, config.dependencies.approvalsFile);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify({ dependencies }, null, 2)}\n`);
  return target;
}
