/**
 * Register of temporary exceptions, `.framework/exceptions.json` (ADR-0019): each names the rule, the
 * files, the reason, who approved it and when it ends. The name is a statement, not a proof: the
 * approval is the merge of the pull request that adds the entry.
 */
import fs from "node:fs";
import path from "node:path";
import { matchesAny } from "./glob.mjs";

export const EXCEPTIONS_FILE = ".framework/exceptions.json";
/** Rules that accept an exception. The others have none, or keep their own mechanism. */
const RULES = ["DOC-1", "DOC-3", "TST-12"];
const MAX_DAYS = 90;
const DAY = 86_400_000;
const HANDLE = /^@[\w-]+(?:\/[\w.-]+)?$/u;

/** @typedef {{ rule: string, paths: string[], reason: string, approvedBy: string, date: string, expires: string }} Exception */

/**
 * Tells whether a value is a real calendar date in ISO format.
 * @param {unknown} value date
 * @returns {boolean}
 */
export function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Lists what is wrong with the dates of an entry.
 * @param {Exception} entry register entry
 * @param {string} today ISO date
 * @returns {string[]}
 */
function dateProblems({ date, expires }, today) {
  const invalid = Object.entries({ date, expires }).filter(([, value]) => !isIsoDate(value)).map(([name]) => `${name} must be a valid date (YYYY-MM-DD)`);
  if (invalid.length > 0) return invalid;
  if (date > today) return ["date is in the future"];
  if (expires < today) return [`expired on ${expires}: remove it, or renew it in a reviewed pull request`];
  return new Date(expires) - new Date(date) > MAX_DAYS * DAY ? [`expires must be within ${MAX_DAYS} days of date`] : [];
}

/**
 * Lists what is wrong with an entry.
 * @param {any} entry register entry
 * @param {string} today ISO date
 * @returns {string[]}
 */
function entryProblems(entry, today) {
  if (!entry || typeof entry !== "object") return ["is not an object"];
  const problems = [];
  if (!RULES.includes(entry.rule)) problems.push(`rule must be one of ${RULES.join(", ")}`);
  if (!Array.isArray(entry.paths) || entry.paths.length === 0) problems.push("paths must list at least one file or folder");
  else if (!entry.paths.every((item) => typeof item === "string" && /^[\w.@-]/u.test(item))) problems.push("each path must start with a folder or file name, not with a wildcard");
  if (typeof entry.reason !== "string" || entry.reason.trim().length < 10) problems.push("reason must explain the exception in at least 10 characters");
  if (typeof entry.approvedBy !== "string" || !HANDLE.test(entry.approvedBy)) problems.push("approvedBy must be a GitHub user or team, such as @ada or @acme/leads");
  return [...problems, ...dateProblems(entry, today)];
}

/**
 * Reads the register.
 * @param {string} cwd repository root
 * @param {string} [today] ISO date
 * @returns {{ active: Exception[], errors: string[] }} entries in force, and problems of the others
 */
export function readExceptions(cwd, today = new Date().toISOString().slice(0, 10)) {
  const file = path.join(cwd, EXCEPTIONS_FILE);
  if (!fs.existsSync(file)) return { active: [], errors: [] };
  let register;
  try {
    register = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return { active: [], errors: [`${EXCEPTIONS_FILE} is not valid JSON.`] };
  }
  if (!Array.isArray(register?.exceptions)) return { active: [], errors: [`${EXCEPTIONS_FILE} needs a list named "exceptions".`] };
  const checked = register.exceptions.map((entry, index) => ({ entry, index, problems: entryProblems(entry, today) }));
  return {
    active: checked.filter(({ problems }) => problems.length === 0).map(({ entry }) => entry),
    errors: checked.filter(({ problems }) => problems.length > 0).map(({ entry, index, problems }) => `Exception ${index + 1} (${entry?.rule ?? "?"}): ${problems.join("; ")}.`),
  };
}

/**
 * Describes an entry for the reviewer.
 * @param {Exception} entry register entry
 * @returns {string}
 */
export function describeException({ rule, paths, reason, approvedBy, expires }) {
  return `${rule} on ${paths.join(", ")} until ${expires}: ${reason.trim()} (${approvedBy})`;
}

/**
 * Separates the files that an exception to a rule covers.
 * @param {string} cwd repository root
 * @param {string} rule rule ID
 * @param {string[]} files changed files the rule applies to
 * @returns {{ files: string[], warnings: string[] }} files the rule still applies to, and one warning per exception used
 */
export function applyExceptions(cwd, rule, files) {
  const entries = readExceptions(cwd).active.filter((entry) => entry.rule === rule);
  const used = entries.filter((entry) => files.some((file) => matchesAny(file, entry.paths)));
  return {
    files: files.filter((file) => !used.some((entry) => matchesAny(file, entry.paths))),
    warnings: used.map((entry) => `Exception used: ${describeException(entry)}`),
  };
}

/**
 * Warns that an old way to declare an exception is about to end.
 * @param {string} form old form
 * @param {string} rule rule ID for the register
 * @param {string} reason declared reason
 * @returns {string}
 */
export function oldFormWarning(form, rule, reason) {
  return `${form} used: ${reason}. This form ends with Keel 1.0: record a ${rule} exception in ${EXCEPTIONS_FILE}.`;
}
