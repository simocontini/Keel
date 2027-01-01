/** Compare the agreement in Git. Human review still authenticates chat approval. */
import path from "node:path";
import { git, showFile } from "./git.mjs";
import { inspectPlan, readAgreement } from "./plan.mjs";

function checkRevision(previous, current) {
  if (previous.history.some((entry, index) => entry !== current.history[index])) {
    return "Keep revision history intact. Append a revision with the reason for the change.";
  }
  if (previous.content !== current.content && previous.history.length === current.history.length) {
    return "The agreement changed without a new revision. Show the difference, obtain consent and record the reason.";
  }
  return null;
}

function readHistory({ cwd, start }, file) {
  const log = git(["log", "--reverse", "--format=%H", `${start}..HEAD`, "--", file], cwd);
  const refs = [start, ...log.split("\n").filter(Boolean)];
  return refs.map((ref) => readAgreement(showFile(ref, file, cwd) ?? ""));
}

function checkHistory(history, errors) {
  let previous;
  for (const current of history) {
    if (previous) {
      const problem = checkRevision(previous, current);
      if (problem) errors.push(problem);
    }
    if (current.history.length) previous = current;
  }
}

function planFiles({ cwd, start, specsDir }, paths, features) {
  // Include deletions and plans created then removed in this range, even if the net diff is empty.
  const log = git(["log", "--format=", "--name-only", "-z", `${start}..HEAD`, "--", specsDir], cwd, false);
  const files = new Set([...paths, ...log.split("\0")].filter((file) =>
    file.startsWith(`${specsDir}/`) && file.endsWith(".md") && !path.posix.basename(file).startsWith("_")));
  for (const file of features) files.add(file);
  return files;
}

function checkStart({ cwd, start }, file, changes, plan) {
  const first = git(["log", "--reverse", "--format=%H", `${start}..HEAD`, "--", ...changes], cwd).split("\n")[0];
  const initial = readAgreement(showFile(start, file, cwd) ?? "");
  const agreed = readAgreement(showFile(first, file, cwd) ?? "");
  if (agreed.history.length <= initial.history.length) {
    plan.errors.push("Refresh the plan with a new revision before or with the first feature code commit.");
  }
  const later = readAgreement(showFile("HEAD", file, cwd) ?? "").history.slice(agreed.history.length);
  plan.warnings.push(...later.map((entry) => `the plan changed after the work started: ${entry.replace(/^\s*-\s*/u, "")}`));
}

function readPlan(context, file, required) {
  const { cwd } = context;
  const history = readHistory(context, file);
  if (!required && !history.some((entry) => entry.active)) return null;
  const text = showFile("HEAD", file, cwd);
  if (!text || !readAgreement(text).active) return { files: [], warnings: [], errors: ["Missing the complete Plan. Restore it or migrate the legacy spec."] };
  const plan = inspectPlan(text, cwd, context.measured);
  checkHistory(history, plan.errors);
  return { ...plan, warnings: [] };
}

function checkPaths(cwd, paths, allowed, errors) {
  if (!allowed.size) return;
  const tracked = new Set(git(["ls-tree", "-r", "--name-only", "-z", "HEAD"], cwd, false).split("\0"));
  const changed = new Set(paths);
  for (const file of allowed) {
    if (!tracked.has(file) && !changed.has(file)) errors.push(`Unknown planned path: ${file}.`);
  }
  for (const file of changed) {
    if (!allowed.has(file)) errors.push(`Unplanned path: ${file}. Reconcile scope with the approved tasks.`);
  }
}

/**
 * Lists the feature documents with a plan that the branch touches.
 * @param {{ cwd: string, base: string, specsDir: string }} context repository, base and specs folder
 * @returns {string[]}
 */
export function changedPlans({ cwd, base, specsDir }) {
  const start = git(["merge-base", base, "HEAD"], cwd);
  return [...planFiles({ cwd, start, specsDir }, [], [])].filter((file) => readAgreement(showFile("HEAD", file, cwd) ?? "").active);
}

/**
 * Tells whether the branch changes a feature document that has, or had, an agreed plan.
 * @param {{ cwd: string, base: string, specsDir: string }} context repository, base and specs folder
 * @returns {boolean}
 */
export function touchesPlan({ cwd, base, specsDir }) {
  const context = { cwd, start: git(["merge-base", base, "HEAD"], cwd) };
  return [...planFiles({ ...context, specsDir }, [], [])].some((file) => readHistory(context, file).some((entry) => entry.active));
}

/**
 * Validate recorded plans and exact changed paths, including deletions and both sides of renames.
 * Notes and warnings tell the reviewer which agreement applies and what changed after the work began.
 */
export function checkPlans({ cwd, base, specsDir, measured }, paths, scope) {
  const start = git(["merge-base", base, "HEAD"], cwd);
  const context = { cwd, start, specsDir, measured };
  const initialized = showFile(start, ".framework/project.json", cwd) !== null;
  const features = new Map([...scope].map(([name, paths]) => [`${specsDir}/${name}.md`, paths]));
  const allowed = new Set();
  const [errors, warnings, notes] = [[], [], []];
  for (const file of planFiles(context, paths, features.keys())) {
    const plan = readPlan(context, file, initialized && features.has(file));
    if (!plan) continue;
    if (features.has(file)) checkStart(context, file, features.get(file), plan);
    errors.push(...plan.errors.map((error) => `${file}: ${error}`));
    warnings.push(...plan.warnings.map((warning) => `${file}: ${warning}`));
    if (plan.revision) notes.push(`${file}: plan at ${plan.revision}.`);
    allowed.add(file);
    for (const entry of plan.files) allowed.add(entry);
  }
  checkPaths(cwd, paths, allowed, errors);
  return { errors, warnings, notes };
}
