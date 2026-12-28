/** Compare the agreement in Git. Human review still authenticates chat approval. */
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

/** Collect plan errors for a committed change including intermediate edits on this branch. */
export function checkPlans({ cwd, base }, files) {
  const start = git(["merge-base", base, "HEAD"], cwd);
  const errors = [];
  for (const file of files) {
    const history = readHistory({ cwd, start }, file);
    if (!history.some((entry) => entry.active)) continue;
    const plan = inspectPlan(showFile("HEAD", file, cwd) ?? "", cwd);
    checkHistory(history, plan.errors);
    errors.push(...plan.errors.map((error) => `${file}: ${error}`));
  }
  return errors;
}
