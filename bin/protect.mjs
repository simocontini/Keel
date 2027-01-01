/** `keel protect` and `keel status --remote`: the rules of the default branch on GitHub. */
import process from "node:process";
import { loadAgreedConfig, PENDING_NOTICE } from "../checks/lib/agreed-config.mjs";
import { loadConfig } from "../checks/lib/config.mjs";
import { chooseBaseRef } from "../checks/lib/git.mjs";
import { applyProtection, inspectProtection } from "../installer/protection.mjs";

const MODES = {
  solo: "solo: you read every pull request and merge it; no formal approval",
  team: "team: another person approves, including the code owners of the files they cover",
};

/**
 * Reads the rules on GitHub with the settings of the target branch and prints what is missing.
 * @param {string} cwd project root
 * @returns {ReturnType<typeof inspectProtection>}
 */
export function reportProtection(cwd) {
  const base = chooseBaseRef({ envBase: process.env.FRAMEWORK_BASE_REF, configBase: loadConfig(cwd).baseRef });
  const { config, pending } = loadAgreedConfig(cwd, base);
  if (pending) console.warn(PENDING_NOTICE);
  const state = inspectProtection({ cwd, config });
  console.log(`${state.repository}, branch ${state.branch}. Review mode ${MODES[state.review]}.`);
  for (const note of state.notes) console.log(`  i ${note}`);
  if (state.ownerProblem) console.log(`  ! ${state.ownerProblem}`);
  for (const gap of state.gaps) console.log(`  ✗ ${gap}`);
  if (state.gaps.length === 0) console.log("  The rules on GitHub match.");
  return state;
}

/**
 * Describes the rules that `--yes` would write.
 * @param {ReturnType<typeof inspectProtection>["ruleset"]} ruleset prepared rules
 */
function printRules(ruleset) {
  const find = (type) => ruleset.rules.find((rule) => rule.type === type)?.parameters;
  const checks = find("required_status_checks")?.required_status_checks.map((item) => item.context) ?? [];
  console.log(`\nRules to apply ("${ruleset.name}"):`);
  console.log("  - changes arrive only through a pull request; no force push, no deletion");
  console.log(`  - checks that must be green: ${checks.join(", ") || "none"}`);
  console.log(`  - approvals: ${find("pull_request").required_approving_review_count}`);
}

/**
 * Runs `keel protect`: shows the rules, and writes them only with --yes.
 * @param {string} cwd project root
 * @param {string[]} args command options
 * @returns {number} exit status: 1 while rules are missing
 */
export function runProtect(cwd, args) {
  if (args.length > 1 || (args.length === 1 && args[0] !== "--yes")) throw new Error("Usage: keel protect [--yes]");
  const state = reportProtection(cwd);
  if (state.gaps.length === 0) return 0;
  printRules(state.ruleset);
  if (args[0] !== "--yes") {
    console.log("\nNothing has changed. To apply them: keel protect --yes");
    return 1;
  }
  applyProtection(state);
  console.log(`\nApplied. Review them at https://github.com/${state.repository}/settings/rules`);
  return 0;
}
