/**
 * Finds what is wrong around a project and says how to fix it, for `keel status`. It reads local
 * files only. Every problem carries an action a person or an agent can take.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { readText } from "./files.mjs";
import { ownerNotice } from "./owners.mjs";
import { pendingDesignNotice, readProjectSettings } from "./project.mjs";
import { approvalSteps, compareVersions } from "./upgrade.mjs";

/** Package name and README title of the starter template repository. */
export const STARTER_NAME = "keel-starter";
export const STARTER_README = "# Keel starter\n";
const AGENTS_PLACEHOLDER = "<Describe the product,";
/** What Keel installs in a product. Its own manifest loses `packageManager` when pnpm packs it. */
const TEMPLATE = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../templates/package.json.tpl"), "utf8"));
const MIN_NODE = TEMPLATE.engines.node.replace(">=", "");

/** @typedef {{ problem: string, fix: string }} Problem */

/**
 * Reads the version of pnpm: the one that started this command, or the one on the path.
 * @param {Record<string, string | undefined>} [env] environment
 * @param {typeof spawnSync} [run] command runner
 * @returns {string | null} version, or null when pnpm does not start
 */
export function pnpmVersion(env = process.env, run = spawnSync) {
  const running = /^pnpm\/(\d\S*)/u.exec(env.npm_config_user_agent ?? "")?.[1];
  if (running) return running;
  // On Windows pnpm is a batch file, which starts only through a shell.
  const { status, stdout } = run("pnpm", ["--version"], { encoding: "utf8", timeout: 10_000, shell: process.platform === "win32" });
  return status === 0 ? stdout.trim() : null;
}

/** Compares Node.js with the oldest version Keel supports. */
function nodeProblems(version) {
  if (compareVersions(version, MIN_NODE) >= 0) return [];
  return [{ problem: `Node.js ${version} is too old: Keel needs ${MIN_NODE} or later.`, fix: "Install the LTS version from https://nodejs.org and open a new terminal." }];
}

/** Checks pnpm against the version the project pins. Projects on npm or Yarn need none. */
function pnpmProblems({ manifest, hasLockfile }, readVersion) {
  const pinned = manifest.packageManager;
  if (!pinned) return hasLockfile ? [{ problem: "package.json does not say which pnpm to use, so CI and computers can differ.", fix: `Add "packageManager": "${TEMPLATE.packageManager}" to package.json.` }] : [];
  const wanted = /^pnpm@(\d+\.\d+\.\d+)/u.exec(pinned)?.[1];
  if (!wanted) return [];
  const version = readVersion();
  const fix = `npm install -g pnpm@${wanted}`;
  if (version === null) return [{ problem: `pnpm does not start. The project uses ${wanted}.`, fix }];
  return version.split(".")[0] === wanted.split(".")[0] ? [] : [{ problem: `pnpm ${version} is running, but the project uses ${wanted}.`, fix }];
}

/** Parses the pnpm lock file. A broken one is pnpm's to report. */
function readLockfile(text) {
  try {
    return parse(text) ?? {};
  } catch {
    return {};
  }
}

/**
 * Lists the direct dependencies that their authors marked as deprecated. The text of the notice is
 * left out: it comes from outside, and agents read this output.
 * @param {string | null} text pnpm-lock.yaml
 * @returns {Problem[]}
 */
function dependencyProblems(text) {
  const { importers = {}, packages = {} } = text === null ? {} : readLockfile(text);
  const direct = Object.values(importers).flatMap((importer) =>
    ["dependencies", "devDependencies", "optionalDependencies"].flatMap((section) => Object.entries(importer?.[section] ?? {})));
  const ids = new Set(direct.map(([name, { version }]) => `${name}@${String(version).split("(")[0]}`));
  return [...ids].filter((id) => packages[id]?.deprecated).sort().map((id) => ({
    problem: `${id.replace(/@(?=[^@]+$)/u, " ")} is no longer maintained.`,
    fix: `Ask your agent to replace it with the update-dependency skill. The reason: pnpm view ${id} deprecated`,
  }));
}

/** Lists the texts of the template that a product should have replaced. */
function leftoverProblems(projectRoot, manifest) {
  if (manifest.name === STARTER_NAME) return [];
  const read = (file) => readText(path.join(projectRoot, file))?.replaceAll("\r\n", "\n") ?? "";
  const found = [];
  if (read("README.md").startsWith(STARTER_README)) found.push({ problem: "README.md still describes the Keel starter.", fix: "Write what your product does and how to start it, or ask your agent to." });
  if (read("AGENTS.md").includes(AGENTS_PLACEHOLDER)) found.push({ problem: "AGENTS.md does not describe the product yet, so agents have to guess.", fix: "Replace the text between < and > under \"Project details\": product, users, rules of the domain." });
  return found;
}

/** Splits an existing notice, "problem: fix" or "problem. Fix", into its parts. */
function fromNotice(notice, separator) {
  if (notice === null) return [];
  const [problem, ...rest] = notice.split(separator);
  const fix = rest.join(separator);
  return [{ problem: `${problem}.`, fix: fix[0].toUpperCase() + fix.slice(1) }];
}

/**
 * Looks for problems in and around a project.
 * @param {string} projectRoot project root
 * @param {{ node?: string, pnpm?: string | null }} [versions] versions in use, read from the computer by default
 * @returns {Problem[]}
 */
export function diagnose(projectRoot, { node = process.versions.node, pnpm } = {}) {
  const manifest = JSON.parse(readText(path.join(projectRoot, "package.json")) ?? "{}");
  const lockfile = readText(path.join(projectRoot, "pnpm-lock.yaml"));
  const settings = readProjectSettings(projectRoot);
  const isProduct = typeof settings?.bootstrap?.completedAt === "string";
  return [
    ...nodeProblems(node),
    ...pnpmProblems({ manifest, hasLockfile: lockfile !== null }, () => (pnpm === undefined ? pnpmVersion() : pnpm)),
    ...approvalSteps(projectRoot).map((fix) => ({ problem: "The installed version of Keel is not among the approved dependencies (DEP-1).", fix })),
    ...dependencyProblems(lockfile),
    ...fromNotice(pendingDesignNotice(settings), ": "),
    ...fromNotice(isProduct ? ownerNotice(projectRoot, settings) : null, ". "),
    ...leftoverProblems(projectRoot, manifest),
  ];
}
