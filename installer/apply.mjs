/**
 * Applies an installation plan and verifies an existing installation.
 */
import fs from "node:fs";
import path from "node:path";
import { readText, sha256, writeText } from "./files.mjs";
import { prepareManifest } from "./manifest.mjs";

export const LOCK_FILE = ".framework/lock.json";

/**
 * Deep-merges `fragment` into `target` (objects only; fragment wins on scalars).
 * @param {Record<string, any>} target existing object
 * @param {Record<string, any>} fragment keys to ensure
 * @returns {Record<string, any>}
 */
export function mergeJson(target, fragment) {
  const result = { ...target };
  for (const [key, value] of Object.entries(fragment)) {
    const isObject = value && typeof value === "object" && !Array.isArray(value);
    result[key] = isObject ? mergeJson(result[key] ?? {}, value) : value;
  }
  return result;
}

/**
 * True when every key of `fragment` is present with the same value in `target`.
 * @param {any} target existing value
 * @param {any} fragment expected subset
 * @returns {boolean}
 */
export function containsJson(target, fragment) {
  if (!fragment || typeof fragment !== "object") return target === fragment;
  return Object.entries(fragment).every(([key, value]) => target && containsJson(target[key], value));
}

/**
 * Computes the content an entry should have given the current file, or null to leave it untouched.
 * @param {object} entry plan entry
 * @param {string | null} current current file content
 * @param {boolean} force overwrite owned files
 * @returns {string | null}
 */
export function desiredContent(entry, current, force) {
  if (entry.kind === "managed") return entry.content;
  if (entry.kind === "owned") return current === null || force ? entry.content : null;
  if (entry.kind === "json") return `${JSON.stringify(mergeJson(JSON.parse(current ?? "{}"), entry.fragment), null, 2)}\n`;
  throw new Error(`Unknown installation entry kind: ${entry.kind}`);
}

/** Normalizes platform line endings and trailing whitespace for pointer files. */
function normalizePointer(content) {
  return content.replaceAll("\r\n", "\n").trimEnd();
}

/** Protects instructions written by the project while upgrading known generated pointers. */
function prepareAdapter(entry, current, previousHash) {
  if (current === null) return { content: entry.content, conflicts: [] };
  const normalized = normalizePointer(current);
  if (normalized === normalizePointer(entry.content)) return { content: null, conflicts: [] };
  const hashes = [current, current.replaceAll("\r\n", "\n")].map(sha256);
  if (normalized === entry.legacy || hashes.includes(previousHash)) return { content: entry.content, conflicts: [] };
  return { content: null, conflicts: ["move the local instructions into AGENTS.md and restore the pointer"] };
}

/** Resolves managed and project-owned entry updates. */
function prepareEntry(entry, current, force, previousHash) {
  if (entry.kind === "adapter") return prepareAdapter(entry, current, previousHash);
  if (entry.mergeManifest && current !== null) return prepareManifest(current, entry.content);
  return { content: desiredContent(entry, current, force), conflicts: [] };
}

/** Computes the proposed content and the report for one file. */
function planWrite(entry, current, force, previousHash) {
  const { content, conflicts } = prepareEntry(entry, current, force, previousHash);
  const action = content === null || content === current ? "unchanged" : current === null ? "created" : "updated";
  const report = { path: entry.path, action };
  if (conflicts.length > 0) report.conflicts = conflicts;
  return { content, report };
}

/**
 * True when a lock path names a file inside the project: relative, without `..`, and with its
 * parent directory resolving (symbolic links followed) inside the project root.
 * @param {string} projectRoot project root
 * @param {string} file path from the lock
 * @returns {boolean}
 */
export function isInsideProject(projectRoot, file) {
  if (path.isAbsolute(file) || file.split(/[\\/]/).includes("..")) return false;
  const parent = path.dirname(path.join(projectRoot, file));
  if (!fs.existsSync(parent)) return true;
  const root = fs.realpathSync(projectRoot);
  const resolved = fs.realpathSync(parent);
  return resolved === root || resolved.startsWith(root + path.sep);
}

/**
 * Plans the removal of files an earlier framework version managed and the plan no longer contains
 * (for example `.claude/skills/` once Claude Code takes the skills from the `keel` plugin). A file is
 * removed only while it still matches the hash in the lock; a locally edited one is kept and reported.
 * @param {Set<string>} planned managed and adapter paths of the current plan
 * @param {Record<string, string>} previous managed hashes from the existing lock
 * @param {string} projectRoot project root
 * @returns {{ path: string, action: string, conflicts?: string[] }[]}
 */
export function staleEntries(planned, previous, projectRoot) {
  return Object.entries(previous)
    .filter(([file]) => !planned.has(file))
    .flatMap(([file, hash]) => {
      if (!isInsideProject(projectRoot, file)) return [{ path: file, action: "unchanged", conflicts: ["lock entry points outside the project: left untouched"] }];
      const current = readText(path.join(projectRoot, file));
      if (current === null) return [];
      if (sha256(current) === hash) return [{ path: file, action: "removed" }];
      return [{ path: file, action: "unchanged", conflicts: ["no longer part of the framework and edited locally: move what you need, then remove it"] }];
    });
}

/**
 * Deletes a file and the parent directories it leaves empty, up to the project root.
 * @param {string} projectRoot project root
 * @param {string} file path relative to the root
 */
function removeManaged(projectRoot, file) {
  fs.rmSync(path.join(projectRoot, file), { force: true });
  let dir = path.dirname(path.join(projectRoot, file));
  while (dir.startsWith(projectRoot + path.sep) && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir);
    dir = path.dirname(dir);
  }
}

/**
 * Applies the plan to the project and writes the lock file.
 * @param {object[]} plan entries from buildPlan
 * @param {{ projectRoot: string, force?: boolean, dryRun?: boolean, lock: Record<string, unknown>, previous?: Record<string, string>, shouldApply?: (entry: object) => boolean }} options
 * @returns {{ path: string, action: string, conflicts?: string[] }[]} what was done
 */
export function applyPlan(plan, { projectRoot, force = false, dryRun = false, lock, previous = {}, shouldApply = () => true }) {
  const log = [];
  const writes = new Map();
  for (const entry of plan) {
    if (!shouldApply(entry)) continue;
    const file = path.join(projectRoot, entry.path);
    const current = writes.has(file) ? writes.get(file) : readText(file);
    const { content, report } = planWrite(entry, current, force, previous[entry.path]);
    if (report.action !== "unchanged") writes.set(file, content);
    log.push(report);
  }
  const managed = Object.fromEntries(plan.filter((entry) => ["managed", "adapter"].includes(entry.kind)).map((entry) => [entry.path, sha256(entry.content)]));
  const stale = staleEntries(new Set(Object.keys(managed)), previous, projectRoot);
  log.push(...stale);
  if (!dryRun) {
    for (const [file, content] of writes) writeText(file, content);
    for (const entry of stale.filter((item) => item.action === "removed")) removeManaged(projectRoot, entry.path);
    writeText(path.join(projectRoot, LOCK_FILE), `${JSON.stringify({ ...lock, managed }, null, 2)}\n`);
  }
  return log;
}

/**
 * Compares one installed file with its plan entry.
 * @param {object} entry entry from buildPlan
 * @param {string | null} current file content, null when it is missing
 * @returns {string | null} error, or null when the file is as expected
 */
function entryError(entry, current) {
  if (current === null) {
    if (entry.removable || entry.layout) return null;
    return `Missing ${entry.path}. ${entry.source ? `Restore it from Git or copy node_modules/@keel/ai-framework/${entry.source}.` : "Run 'keel sync'."}`;
  }
  if (entry.kind === "managed" && current !== entry.content) return `${entry.path} differs from the framework version (edited locally or framework upgraded). Run 'keel sync'.`;
  if (entry.kind === "json" && !containsJson(JSON.parse(current), entry.fragment)) return `${entry.path} lacks the framework settings. Run 'keel sync'.`;
  if (entry.kind === "adapter" && normalizePointer(current) !== normalizePointer(entry.content)) return `${entry.path} must only point to AGENTS.md. Move local instructions there. Expected content: ${entry.content.trim()}`;
  return null;
}

/**
 * Verifies that the project matches the plan (no drift, nothing missing).
 * @param {object[]} plan entries from buildPlan
 * @param {{ projectRoot: string, lockedPaths: string[], notCreated?: string[] }} options `notCreated` lists templates newer than the project
 * @returns {string[]} errors
 */
export function verifyPlan(plan, { projectRoot, lockedPaths, notCreated = [] }) {
  const isDeclined = (entry, current) => current === null && entry.kind === "owned" && notCreated.includes(entry.path);
  const errors = plan.map((entry) => {
    const current = readText(path.join(projectRoot, entry.path));
    return isDeclined(entry, current) ? null : entryError(entry, current);
  }).filter((error) => error !== null);
  const expected = new Set(plan.filter((entry) => ["managed", "adapter"].includes(entry.kind)).map((entry) => entry.path));
  const stale = lockedPaths.filter((file) => !expected.has(file)).map((file) => `${file} is no longer part of the framework. Run 'keel sync' to remove it.`);
  return [...errors, ...stale];
}
