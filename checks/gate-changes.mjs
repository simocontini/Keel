/**
 * Check `gate-changes` (standard SEC-A3): the scripts behind the required commands can fail, and a
 * person sees every change to the files that decide how the project is verified (ADR-0016).
 */
import path from "node:path";
import { git, showFile, trackedFiles } from "./lib/git.mjs";
import { matchesAny } from "./lib/glob.mjs";
import { createResult } from "./result.mjs";

const GATE_FILES = [
  ".framework/**", ".github/workflows/**", ".github/actions/**", "{.github/,docs/,}CODEOWNERS",
  "{**/,}eslint.config.*", "{**/,}tsconfig*.json", "{**/,}{vite,vitest,playwright}.config.*",
  "{**/,}.npmrc", ".pnpmfile.cjs", "pnpm-workspace.yaml",
];
/** Written by `keel bootstrap` and by the installer; other checks validate them. */
const VERIFIED_ELSEWHERE = [".framework/project.json", ".framework/lock.json", ".framework/standards/**", ".framework/methodology/**"];
const STATUS = { A: "added", D: "removed" };
const NO_OP = /^(?:|:|true|exit 0|echo\b[^|]*)$/u;
const IGNORED_FAILURE = /(?:\|\||;)\s*(?::|true|exit 0|echo\b[^|&;]*)\s*$/u;
const IN_BACKGROUND = /[^&]&\s*$/u;
const RUN_SCRIPT = /^pnpm (?:run )?([\w:.-]+)$/u;
const RUN_IN_WORKSPACES = /\bpnpm(?=.*(?:\s-r\b|--recursive|--filter|\s-F\b)).*\brun ([\w:.-]+)/u;

/**
 * Tells whether a script succeeds whatever the tools it runs report.
 * @param {string} script package script
 * @returns {boolean}
 */
export function isNeutralized(script) {
  const text = script.trim();
  if (IGNORED_FAILURE.test(text) || IN_BACKGROUND.test(text)) return true;
  return text.split("&&").every((part) => NO_OP.test(part.trim()));
}

/**
 * Reads the scripts and gate settings of a manifest.
 * @param {string | null} text package.json content
 * @returns {Record<string, any>} empty when the manifest is missing or invalid
 */
function parseManifest(text) {
  try {
    return JSON.parse(text ?? "{}");
  } catch {
    return {};
  }
}

/**
 * Checks one required script and, when it is recursive, the same script in the workspaces.
 * @param {string} name script name
 * @param {Map<string, Record<string, any>>} manifests manifests by path
 * @returns {string[]} errors
 */
function scriptErrors(name, manifests) {
  const script = manifests.get("package.json")?.scripts?.[name];
  if (typeof script !== "string") return [`package.json has no scripts.${name}, which a required CI command runs.`];
  const inner = RUN_IN_WORKSPACES.exec(script)?.[1];
  const places = [["package.json", name, script]];
  for (const [file, manifest] of inner ? manifests : []) {
    const value = manifest.scripts?.[inner];
    if (file !== "package.json" && typeof value === "string") places.push([file, inner, value]);
  }
  return places
    .filter(([, , value]) => isNeutralized(value))
    .map(([file, key, value]) => `${file} scripts.${key} cannot fail: '${value}'. A required CI command runs it, so it must report failures (SEC-A3).`);
}

/**
 * Describes the scripts and tool settings of a manifest that changed.
 * @param {string} file manifest path
 * @param {Record<string, any>} before manifest at the base
 * @param {Record<string, any>} after manifest at HEAD
 * @returns {string[]} one line per change
 */
function manifestChanges(file, before, after) {
  const flat = ({ scripts = {}, packageManager, pnpm }) => ({
    ...Object.fromEntries(Object.entries(scripts).map(([name, value]) => [`scripts.${name}`, value])),
    packageManager,
    pnpm: pnpm && JSON.stringify(pnpm),
  });
  const [old, current] = [flat(before), flat(after)];
  return Object.keys({ ...old, ...current })
    .filter((key) => old[key] !== undefined && old[key] !== current[key])
    .map((key) => `${file}: ${key} ${current[key] === undefined ? "removed" : `changed from '${old[key]}' to '${current[key]}'`}`);
}

/**
 * Lists every change since the base that a reviewer must look at.
 * @param {{ cwd: string, base: string }} context repository root and base ref
 * @returns {string[]}
 */
function reviewList({ cwd, base }) {
  const start = git(["merge-base", base, "HEAD"], cwd);
  const fields = git(["diff", "--name-status", "--no-renames", "-z", start, "HEAD"], cwd, false).split("\0");
  const changes = [];
  for (let index = 0; index + 1 < fields.length; index += 2) changes.push([fields[index], fields[index + 1]]);
  return changes.flatMap(([status, file]) => {
    if (path.posix.basename(file) === "package.json") {
      return manifestChanges(file, parseManifest(showFile(start, file, cwd)), parseManifest(showFile("HEAD", file, cwd)));
    }
    if (!matchesAny(file, GATE_FILES) || matchesAny(file, VERIFIED_ELSEWHERE)) return [];
    return [`${file}: ${STATUS[status] ?? "changed"}`];
  });
}

/**
 * Runs the gate-changes check.
 * @param {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkGateChanges({ cwd, base, config }) {
  const result = createResult("gate-changes");
  const files = trackedFiles(cwd).filter((file) => path.posix.basename(file) === "package.json" && !file.includes("node_modules/"));
  const manifests = new Map(files.map((file) => [file, parseManifest(showFile("HEAD", file, cwd))]));
  const required = config.ci.requiredCommands.map((command) => RUN_SCRIPT.exec(command)?.[1]).filter((name) => name && name !== "install");
  result.errors.push(...required.flatMap((name) => scriptErrors(name, manifests)));
  result.warnings.push(...reviewList({ cwd, base }));
  result.notes.push(`${required.length} required script(s) checked, ${result.warnings.length} change(s) to review.`);
  return result;
}
