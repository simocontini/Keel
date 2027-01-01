/**
 * Check `exceptions` (SEC-A3): every entry of the register is complete, limited to some files and
 * still in force, and the reviewer sees all of them.
 */
import { describeException, readExceptions } from "./lib/exceptions.mjs";
import { createResult } from "./result.mjs";

const NOTICE_DAYS = 14;

/**
 * Runs the exceptions check.
 * @param {{ cwd: string }} context repository root
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkExceptions({ cwd }) {
  const result = createResult("exceptions");
  const { active, errors } = readExceptions(cwd);
  result.errors.push(...errors);
  result.notes.push(active.length === 0 ? "No exception in force." : `${active.length} exception(s) in force:`, ...active.map(describeException));
  const soon = new Date(Date.now() + NOTICE_DAYS * 86_400_000).toISOString().slice(0, 10);
  result.warnings.push(...active.filter(({ expires }) => expires <= soon).map((entry) => `${entry.rule} on ${entry.paths.join(", ")} expires on ${entry.expires}: from the next day the check fails.`));
  return result;
}
