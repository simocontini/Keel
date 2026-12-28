/** Parse the line-oriented agreement in the feature document. Never execute proof text. */
const HEADINGS = new Map([
  ["acceptance criteria", "criteria"], ["criteri di accettazione", "criteria"],
  ["plan", "plan"], ["piano", "plan"], ["proof", "proof"], ["prove", "proof"],
  ["revisions", "revisions"], ["revisioni", "revisions"], ["evidence", "evidence"], ["esiti", "evidence"],
]);

function sections(text, errors) {
  const groups = {};
  let section;
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.+)$/u.exec(line);
    if (heading) {
      section = HEADINGS.get(heading[1].toLowerCase());
      if (section && groups[section]) errors.push(`Duplicate section: ${heading[1]}.`);
      if (section) groups[section] = [];
    } else if (line && section) groups[section].push(line);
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
    const [, id, tick] = match;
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

/** Validate a single approved feature plan and its proof matrix. */
export function inspectPlan(text) {
  const errors = [];
  const group = sections(text, errors);
  const ids = readCriteria(group.criteria ?? [], errors);
  const proofs = readRows(group.proof ?? [], { pattern: /^- (P[1-9]\d*)$/u, count: 5, label: "proof" }, errors);
  checkLinks(ids, proofs, "proof", errors);
  return { errors };
}
