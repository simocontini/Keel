/** Parse the line-oriented agreement in the feature document. Never execute proof text. */
import { createRequire } from "node:module";
import { showFile } from "./git.mjs";

const load = createRequire(import.meta.url);
const HEADINGS = new Map([
  ["acceptance criteria", "criteria"], ["criteri di accettazione", "criteria"],
  ["plan", "plan"], ["piano", "plan"], ["proof", "proof"], ["prove", "proof"],
  ["revisions", "revisions"], ["revisioni", "revisions"], ["evidence", "evidence"], ["esiti", "evidence"],
]);

function recordAgreement(lines, section, line) {
  if (!line || section === "revisions" || section === "evidence") return;
  lines.push(section === "plan" ? line.replace(/^- \[[xX ]\] /u, "- ") : line);
}

function sections(text, errors) {
  const groups = { agreement: [] };
  let section;
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.+)$/u.exec(line);
    if (heading) {
      section = HEADINGS.get(heading[1].toLowerCase());
      if (section && groups[section]) errors.push(`Duplicate section: ${heading[1]}.`);
      if (section) groups[section] = [];
    } else if (line && section) groups[section].push(line);
    recordAgreement(groups.agreement, section, line);
  }
  return groups;
}

function readCriteria(lines, errors) {
  const ids = new Set();
  for (const line of lines) {
    const id = /^([1-9]\d*)\.\s+\S/u.exec(line)?.[1];
    if (!id || ids.has(id)) errors.push(`Use a unique numbered criterion on each line: ${line}`);
    else ids.add(id);
  }
  if (!ids.size) errors.push("Missing numbered acceptance criteria.");
  return ids;
}

function list(text) {
  return text.split(",").map((value) => value.trim());
}

function readRows(lines, { pattern, count, label }, errors) {
  const rows = new Map();
  for (const line of lines) {
    const cells = line.split("|").map((entry) => entry.trim());
    const match = pattern.exec(cells.shift());
    if (!match || cells.length !== count || cells.some((value) => !value)) {
      errors.push(`Malformed ${label} row: ${line}`);
      continue;
    }
    const { id, tick } = match.groups;
    if (rows.has(id)) errors.push(`Duplicate ${label} ${id}.`);
    rows.set(id, { id, tick, cells });
  }
  return rows;
}

function checkLinks(ids, rows, kind, errors) {
  const covered = new Set();
  for (const { id, cells } of rows.values()) {
    for (const key of list(cells[0])) {
      if (!ids.has(key)) errors.push(`${id} references unknown criterion ${key}.`);
      covered.add(key);
    }
  }
  for (const key of ids) {
    if (!covered.has(key)) errors.push(`Criterion ${key} has no ${kind}.`);
  }
}

const ROWS = {
  task: { pattern: /^- \[(?<tick>[xX ])\] (?<id>T[1-9]\d*)$/u, count: 4, label: "task" },
  proof: { pattern: /^- (?<id>P[1-9]\d*)$/u, count: 5, label: "proof" },
  revision: { pattern: /^- (?<id>R[1-9]\d*)$/u, count: 1, label: "revision" },
  result: { pattern: /^- (?<id>P[1-9]\d*)$/u, count: 3, label: "evidence" },
};

function isPlaceholder(value) {
  return /^(?:tbd|todo|pending|n\/a|none|pass|ok|[-?.…]+|<.*>)$/iu.test(value);
}

function checkFields(lines, errors) {
  const values = lines.filter((line) => !line.startsWith("- "));
  if (values.some((line) => !/^(?:Scope|Risks|Rollback):/u.test(line))) errors.push("Unknown Plan field or malformed task row.");
  for (const key of ["Scope", "Risks", "Rollback"]) {
    const matches = values.filter((line) => line.startsWith(key + ":"));
    const value = matches[0]?.slice(key.length + 1).trim();
    if (matches.length !== 1 || !value || isPlaceholder(value)) errors.push(`Provide one ${key} field in Plan.`);
  }
}

function checkTasks(lines, errors) {
  checkFields(lines, errors);
  const tasks = readRows(lines.filter((line) => line.startsWith("- ")), ROWS.task, errors);
  const files = new Set();
  const earlier = new Set();
  for (const { id, tick, cells } of tasks.values()) {
    if (tick === " ") errors.push(`${id} is open. Complete and verify it before handoff.`);
    if (isPlaceholder(cells[3])) errors.push(`${id} needs an action.`);
    for (const dep of list(cells[1])) {
      if (dep !== "-" && !earlier.has(dep)) errors.push(`${id} requires an earlier dependency instead of ${dep}.`);
    }
    addFiles({ id, cells }, files, errors);
    earlier.add(id);
  }
  return { tasks, files };
}

function addFiles({ id, cells }, files, errors) {
  for (const file of list(cells[2])) {
    if (!file || isPlaceholder(file) || !isRepoPath(file)) errors.push(`${id} needs an exact repository path.`);
    else files.add(file);
  }
}

function isRepoPath(file) {
  return !/[\\:*?\x00]/u.test(file) && !file.split("/").some((part) => ["", ".", ".."].includes(part));
}

function isSkipped(ts, node) {
  const options = node.arguments[1];
  if (!options || !ts.isObjectLiteralExpression(options)) return false;
  return options.properties.some((prop) =>
    ["skip", "todo", "only"].includes(prop.name?.text) && prop.initializer?.kind !== ts.SyntaxKind.FalseKeyword);
}

// Use the existing TypeScript peer only for planned changes. Read committed sources,
// never import a test, run a command from a spec or follow a working-tree symlink.
function readTestNames(file, cwd) {
  const names = new Set();
  if (!isRepoPath(file) || !/\.(?:test|spec)\.(?:[cm]?[jt]s|[jt]sx)$/u.test(file)) return names;
  const source = showFile("HEAD", file, cwd);
  if (!source) return names;
  const ts = load("typescript");
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const call = node.expression.getText(tree);
      if (/\.(?:skip|todo|only|fixme)$/u.test(call) || isSkipped(ts, node)) return;
      const title = node.arguments[0];
      if (/^(?:it|test)$/u.test(call) && title && ts.isStringLiteralLike(title) && node.arguments.length > 1) names.add(title.text);
    }
    ts.forEachChild(node, visit);
  }
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  visit(tree);
  return names;
}

function checkProofs({ proofs, evidence, revision }, cwd, errors) {
  const tests = new Map();
  for (const { id, cells } of proofs.values()) {
    const [, file, title, command, expected] = cells;
    if (!tests.has(file)) tests.set(file, readTestNames(file, cwd));
    if (!tests.get(file).has(title)) errors.push(`${id} needs an active named test "${title}" in ${file}.`);
    if ([command, expected].some(isPlaceholder)) errors.push(`${id} needs a command and expected outcome.`);
    const [ref, status, observed] = evidence.get(id)?.cells ?? [];
    if (!observed || isPlaceholder(observed)) errors.push(`${id} needs observed evidence.`);
    else if (status !== "pass" || ref !== revision) errors.push(`${id} needs a pass for ${revision}.`);
  }
  for (const id of evidence.keys()) {
    if (!proofs.has(id)) errors.push(`Evidence references unknown proof ${id}.`);
  }
}

function readRevisions(lines, errors) {
  const entries = readRows(lines, ROWS.revision, errors);
  let number = 1;
  for (const { id, cells } of entries.values()) {
    if (id !== "R" + number || isPlaceholder(cells[0])) errors.push(`Expected R${number} with a reason.`);
    number += 1;
  }
  if (!entries.size) errors.push("Record the agreement in Revisions starting at R1.");
  return [...entries.keys()].at(-1);
}

/** Compare agreed content independently of completion ticks and the result log. */
export function readAgreement(text) {
  const group = sections(text, []);
  return {
    active: Boolean(group.plan || group.proof || group.revisions),
    content: group.agreement.join("\n"),
    history: group.revisions ?? [],
  };
}

/** Validate the tasks, proof matrix and recorded outcomes for a single feature document. */
export function inspectPlan(text, cwd) {
  const errors = [];
  const group = sections(text, errors);
  const ids = readCriteria(group.criteria ?? [], errors);
  const { tasks, files } = checkTasks(group.plan ?? [], errors);
  const proofs = readRows(group.proof ?? [], ROWS.proof, errors);
  const evidence = readRows(group.evidence ?? [], ROWS.result, errors);
  const revision = readRevisions(group.revisions ?? [], errors);
  checkLinks(ids, tasks, "task", errors);
  checkLinks(ids, proofs, "proof", errors);
  checkProofs({ proofs, evidence, revision }, cwd, errors);
  return { errors, files, revision };
}
