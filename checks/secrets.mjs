/**
 * Check `secrets` (standard SEC-3): no credentials or key files in the repository.
 * Scans lines added since the base ref, or every tracked file with `--all`.
 * A line may be waived with `keel-allow-secret: <reason>` when it is a known fake.
 */
import fs from "node:fs";
import path from "node:path";
import { git, trackedFiles } from "./lib/git.mjs";
import { matchesAny } from "./lib/glob.mjs";
import { createResult } from "./result.mjs";

export const SECRET_PATTERNS = [
  { id: "private-key", regex: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/ },
  { id: "aws-access-key", regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: "github-token", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/ },
  { id: "slack-token", regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: "stripe-live-key", regex: /\b[sr]k_live_[A-Za-z0-9]{20,}\b/ },
  { id: "google-api-key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: "anthropic-key", regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { id: "openai-key", regex: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { id: "connection-string-password", regex: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:[^\s@/]{6,}@/i },
  { id: "assigned-secret", regex: /\b(?:api[_-]?key|secret|password|passwd|token)\b["']?\s*[:=]\s*["'][^"'\s]{16,}["']/i },
];

const FORBIDDEN_FILES = ["**/.env", "**/.env.*", "**/*.pem", "**/*.key", "**/*.p12", "**/*.pfx", "**/id_rsa*", "**/id_ed25519*"];
const ALLOWED_FILES = ["**/.env.example", "**/.env.sample", "**/.env.template"];
const WAIVER = /keel-allow-secret:\s*\S{3,}/;
const MAX_FILE_BYTES = 1024 * 1024;

/**
 * Returns the ids of secret patterns matched by a line.
 * @param {string} line source line
 * @returns {string[]}
 */
function matchPatterns(line) {
  return SECRET_PATTERNS.filter((pattern) => pattern.regex.test(line)).map((pattern) => pattern.id);
}

/**
 * Returns the ids of secret patterns matched by a line (empty when waived).
 * @param {string} line source line
 * @returns {string[]}
 */
export function findSecrets(line) {
  return WAIVER.test(line) ? [] : matchPatterns(line);
}

/**
 * True when a path is a key or env file that must never be committed.
 * @param {string} file repository-relative path
 * @returns {boolean}
 */
export function isForbiddenFile(file) {
  return matchesAny(file, FORBIDDEN_FILES) && !matchesAny(file, ALLOWED_FILES);
}

const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

/**
 * Parses `git diff -U0` output into added lines with file and line number.
 * @param {string} diff unified diff text
 * @returns {{ file: string, line: number, text: string }[]}
 */
export function addedLines(diff) {
  const lines = [];
  let file = null;
  let next = 0;
  for (const raw of diff.split("\n")) {
    const hunk = HUNK.exec(raw);
    if (raw.startsWith("+++ ")) file = raw.startsWith("+++ b/") ? raw.slice(6) : null;
    else if (hunk) next = Number(hunk[1]);
    else if (file && raw.startsWith("+")) lines.push({ file, line: next++, text: raw.slice(1) });
  }
  return lines;
}

/**
 * Reads every tracked text file as candidate lines.
 * @param {string} cwd repository root
 * @returns {{ file: string, line: number, text: string }[]}
 */
function allTrackedLines(cwd) {
  return trackedFiles(cwd).flatMap((file) => {
    const absolute = path.join(cwd, file);
    if (!fs.existsSync(absolute) || fs.statSync(absolute).size > MAX_FILE_BYTES) return [];
    const content = fs.readFileSync(absolute, "utf8");
    if (content.includes("\u0000")) return [];
    return content.split("\n").map((text, index) => ({ file, line: index + 1, text }));
  });
}

/**
 * Runs the secrets check.
 * @param {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG, all?: boolean }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkSecrets({ cwd, base, config, all = false }) {
  const result = createResult("secrets");
  const files = all ? trackedFiles(cwd) : git(["diff", "--name-only", "--diff-filter=AR", `${base}...HEAD`], cwd).split("\n").filter(Boolean);
  for (const file of files.filter(isForbiddenFile)) result.errors.push(`Key or env file must not be committed: ${file}`);
  const lines = all ? allTrackedLines(cwd) : addedLines(git(["diff", "-U0", "--no-color", `${base}...HEAD`], cwd));
  for (const { file, line, text } of lines) {
    if (matchesAny(file, config.secrets.ignoreGlobs)) continue;
    const ids = findSecrets(text);
    if (!all && ids.length === 0 && matchPatterns(text).length > 0) result.warnings.push(`${file}:${line} is marked as a fake secret: check that it is one.`);
    if (ids.length > 0) result.errors.push(`Possible secret (${ids.join(", ")}) at ${file}:${line}. Remove it and rotate it; if it is a known fake add 'keel-allow-secret: <reason>' on the line.`);
  }
  result.notes.push(`${lines.length} line(s) scanned${all ? " in all tracked files" : " added since base"}.`);
  return result;
}
