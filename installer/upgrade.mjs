/**
 * Tells what a person has to do after an upgrade: the migration steps of the changelog and the
 * project-owned files whose template changed. `keel sync` rewrites only managed files (ADR-0024).
 */
import fs from "node:fs";
import path from "node:path";
import { FRAMEWORK_REPO } from "./adapters.mjs";
import { APPROVALS_FILE } from "./approvals.mjs";
import { readText } from "./files.mjs";

export const PACKAGE = "@keel/ai-framework";
export const TEMPLATE_HISTORY = "installer/template-history.json";
const RELEASE = /^## \[(\d+\.\d+\.\d+)\][^\n]*\n/mu;
const MAX_TITLE = 100;

/** An entry ends with what to do: `Migration: …`, or `Migration (optional): …`. */
const MIGRATION = / Migration(?: \((optional)\)| for an existing project)?: /u;

/** @typedef {{ version: string, title: string, text: string, isOptional: boolean }} Migration */
/** @typedef {Record<string, { sha: string, added: string, changed: string }>} TemplateHistory */

/** Compares two X.Y.Z versions: negative when `a` is older. */
export const compareVersions = (a, b) => a.localeCompare(b, "en", { numeric: true });

/**
 * Names a changelog entry with its first words.
 * @param {string} entry entry text on one line
 * @returns {string}
 */
function entryTitle(entry) {
  const [title] = entry.split(/[.:;](?:\s|$)/u);
  return title.length <= MAX_TITLE ? title : `${title.slice(0, title.lastIndexOf(" ", MAX_TITLE))}…`;
}

/**
 * Lists the migration steps of the releases after `from`, up to `to`, oldest first.
 * @param {string} changelog framework changelog
 * @param {string} from version the project had
 * @param {string} to version now installed
 * @returns {Migration[]}
 */
export function migrationsBetween(changelog, from, to) {
  const [, ...parts] = changelog.split(RELEASE);
  const releases = parts.flatMap((version, index) => (index % 2 === 0 ? [{ version, body: parts[index + 1] }] : []));
  return releases
    .filter(({ version }) => compareVersions(version, from) > 0 && compareVersions(version, to) <= 0)
    .sort((a, b) => compareVersions(a.version, b.version))
    .flatMap(({ version, body }) => body.split(/^(?:- |### .*\n)/mu).flatMap((entry) => {
      const [about, optional, text] = entry.replace(/\s+/gu, " ").trim().split(MIGRATION);
      return text && !/^none\b/iu.test(text) ? [{ version, title: entryTitle(about), text, isOptional: Boolean(optional) }] : [];
    }));
}

/**
 * Lists the project-owned files whose template changed after `from` and differs from the project's
 * copy, and the templates added since then that the project does not have.
 * @param {object[]} plan entries from buildPlan
 * @param {{ projectRoot: string, history: TemplateHistory, from: string }} context project, template history and previous version
 * @returns {{ path: string, source: string, isNew: boolean }[]}
 */
export function changedTemplates(plan, { projectRoot, history, from }) {
  return plan.flatMap(({ kind, path: file, source, content }) => {
    const record = history[source];
    if (kind !== "owned" || !record || compareVersions(record.changed, from) <= 0) return [];
    const current = readText(path.join(projectRoot, file));
    const isNew = compareVersions(record.added, from) > 0;
    // A file that is missing but existed before was removed by the project on purpose.
    if (current === null ? !isNew : current.replaceAll("\r\n", "\n") === content) return [];
    return [{ path: file, source, isNew: current === null }];
  });
}

/**
 * Lists the templates newer than the project that an upgrade does not create, to record in the lock
 * file: `keel status` must not ask for a file the project never had.
 * @param {object[]} plan plan entries that this installation does not apply
 * @param {{ projectRoot: string, history: TemplateHistory, lock: { framework: string, notCreated?: string[] } }} context previous lock and template history
 * @returns {string[]} sorted paths
 */
export function listNotCreated(plan, { projectRoot, history, lock }) {
  const isNewer = ({ source }) => history[source] !== undefined && compareVersions(history[source].added, lock.framework) > 0;
  return plan
    .filter((entry) => entry.kind === "owned" && (isNewer(entry) || (lock.notCreated ?? []).includes(entry.path)))
    .map((entry) => entry.path)
    .filter((file) => !fs.existsSync(path.join(projectRoot, file)))
    .sort();
}

/**
 * Asks for the approval of the framework version when the approvals file does not have it (DEP-1).
 * @param {string} projectRoot project root
 * @returns {string[]}
 */
export function approvalSteps(projectRoot) {
  const approvals = readText(path.join(projectRoot, APPROVALS_FILE));
  const manifest = JSON.parse(readText(path.join(projectRoot, "package.json")) ?? "{}");
  const spec = manifest.devDependencies?.[PACKAGE] ?? manifest.dependencies?.[PACKAGE];
  if (approvals === null || !spec) return [];
  const isApproved = (JSON.parse(approvals).dependencies ?? []).some((entry) => entry.name === PACKAGE && entry.spec === spec);
  return isApproved ? [] : [`Approve this version: in ${APPROVALS_FILE} record ${PACKAGE} with the spec "${spec}", your name and today's date.`];
}

/** Formats migration steps. */
const migrationLines = (migrations) => migrations.map(({ version, title, text }) => `\n${version} · ${title}\n  → ${text}`);

/** Formats the files to compare, or nothing when there are none. */
function templateLines(files, from, to) {
  if (files.length === 0) return [];
  return [
    "",
    "Your files that have a newer template. Yours are unchanged: compare them, or ask your agent to bring over what you need.",
    ...files.map(({ path: file, source, isNew }) => `  ${file}${isNew ? " (new, not created)" : ""}\n      node_modules/${PACKAGE}/${source}`),
    `  What changed: https://github.com/${FRAMEWORK_REPO}/compare/v${from}...v${to}`,
  ];
}

/**
 * Writes the steps that follow an upgrade.
 * @param {{ frameworkRoot: string, projectRoot: string, plan: object[], tools: string[], from: string, to: string }} options installation and versions
 * @returns {string[]} lines to print, empty when nothing is left to do
 */
export function upgradeSteps({ frameworkRoot, projectRoot, plan, tools, from, to }) {
  const approval = approvalSteps(projectRoot);
  if (compareVersions(from, to) >= 0) return approval;
  const read = (file) => fs.readFileSync(path.join(frameworkRoot, file), "utf8");
  const migrations = migrationsBetween(read("CHANGELOG.md"), from, to);
  const optional = migrations.filter(({ isOptional }) => isOptional);
  const files = changedTemplates(plan, { projectRoot, history: JSON.parse(read(TEMPLATE_HISTORY)), from });
  return [
    "",
    `From ${from} to ${to}. To do by hand, in this order:`,
    ...approval.map((step) => `\n${step}`),
    ...migrationLines(migrations.filter(({ isOptional }) => !isOptional)),
    ...(optional.length > 0 ? ["", "Optional:", ...migrationLines(optional)] : []),
    ...templateLines(files, from, to),
    ...(tools.includes("claude") ? ["", "Claude Code plugins, from a terminal, then restart it:", ...["marketplace update keel", "update keel@keel", "update keel-guard@keel"].map((step) => `  claude plugin ${step}`)] : []),
    "",
    `To read this again: keel sync --dry-run --from ${from}`,
  ];
}
