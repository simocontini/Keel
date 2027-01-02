/**
 * keel-check: runs the framework gates. Exit code 1 when any check fails.
 *
 *   keel-check all [--base <ref>]          run every check
 *   keel-check guard [--base <ref>]        run the checks that only read the repository (ADR-0016)
 *   keel-check api|docs|dependencies|gate-changes|secrets|specs [--base <ref>]
 *   keel-check tests [--base <ref>] [--pr-body <file>]
 *   keel-check ci-policy
 *   keel-check adapters                    installed rules/skills/adapters match the framework version
 *   keel-check evidence [--base <ref>]     the tests named by the plan ran and passed
 *   keel-check exceptions                  the register of exceptions is complete and nothing has expired
 *   keel-check project                     validate .framework/project.json when present
 *   keel-check rule-ids                    validate rule citations in tracked paths and text
 *   keel-check secrets --all               scan every tracked file
 *   keel-check dependencies --verify-registry
 *   keel-check dependencies --init         write the baseline approvals file (first adoption)
 *
 * Gate settings come from the merge base with the base ref, not from the branch under check (ADR-0012).
 * Base ref: --base, else $FRAMEWORK_BASE_REF, else `baseRef` in .framework/config.json.
 */
import process from "node:process";
import { checkAdapters, checkApi, checkCiPolicy, checkDependencies, checkDocs, checkEslintDisables, checkEvidence, checkExceptions, checkGateChanges, checkProject, checkRuleIds, checkSecrets, checkSpecs, checkTests, loadConfig, writeBaselineApprovals } from "./index.mjs";
import { loadAgreedConfig, PENDING_NOTICE } from "./lib/agreed-config.mjs";
import { chooseBaseRef, git, refExists } from "./lib/git.mjs";

const NEEDS_BASE = new Set(["api", "docs", "dependencies", "evidence", "gate-changes", "secrets", "specs", "tests"]);
const CHECKS = {
  adapters: checkAdapters,
  api: checkApi,
  "ci-policy": (context) => checkCiPolicy(context),
  dependencies: (context) => checkDependencies(context),
  docs: (context) => checkDocs(context),
  "eslint-disables": (context) => checkEslintDisables(context),
  evidence: (context) => checkEvidence(context),
  exceptions: (context) => checkExceptions(context),
  "gate-changes": (context) => checkGateChanges(context),
  project: checkProject,
  "rule-ids": (context) => checkRuleIds(context),
  secrets: (context) => checkSecrets(context),
  specs: checkSpecs,
  tests: checkTests,
};

/** Names a person can pass to `keel-check`. They are a stable interface (docs/stability.en.md). */
export const CHECK_NAMES = [...Object.keys(CHECKS), "all", "guard"];

/** Checks that neither run project code nor need its test results, safe on an untrusted branch. */
const GUARD = ["ci-policy", "dependencies", "docs", "eslint-disables", "exceptions", "gate-changes", "project", "rule-ids", "secrets", "specs"];

/**
 * Lists the checks behind a command.
 * @param {string} command command line argument
 * @returns {string[]}
 */
function checkNames(command) {
  if (command === "all") return Object.keys(CHECKS);
  return command === "guard" ? GUARD : [command];
}

/**
 * Parses argv into a command and flags.
 * @param {string[]} argv arguments after the script name
 * @returns {{ command: string, base?: string, prBodyFile?: string, flags: Set<string> }}
 */
function parseArgs(argv) {
  const [command = "all", ...rest] = argv;
  const valueAfter = (flag) => rest.includes(flag) ? rest[rest.indexOf(flag) + 1] : undefined;
  return { command, base: valueAfter("--base"), prBodyFile: valueAfter("--pr-body"), flags: new Set(rest.filter((arg) => arg.startsWith("--"))) };
}

/**
 * Escapes text for a GitHub workflow command, so that repository content cannot start another one.
 * @param {string} text message
 * @returns {string}
 */
export function escapeAnnotation(text) {
  return text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

/**
 * Prints a result and returns true when it passed.
 * @param {import("./result.mjs").CheckResult} result
 * @returns {boolean}
 */
function report(result) {
  const passed = result.errors.length === 0;
  const lines = [
    `${passed ? "PASS" : "FAIL"}  ${result.name}`,
    ...result.notes.map((note) => `      ${note}`),
    ...result.warnings.map((warning) => `   !  ${warning}`),
    ...result.errors.map((error) => `   ✗  ${error}`),
    ...(process.env.GITHUB_ACTIONS === "true" ? result.warnings.map((warning) => `::warning title=Keel ${result.name}::${escapeAnnotation(warning)}`) : []),
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
  return passed;
}

/**
 * Runs the requested framework checks.
 * @param {string[]} argv command and flags
 * @returns {Promise<number>} process exit code
 */
export async function runChecks(argv) {
  const { command, base: cliBase, flags, prBodyFile } = parseArgs(argv);
  if (flags.has("--pr-body") && (!prBodyFile || prBodyFile.startsWith("--"))) {
    console.error("Provide a PR body file after --pr-body.");
    return 2;
  }
  const cwd = git(["rev-parse", "--show-toplevel"], process.cwd());
  const config = loadConfig(cwd);
  if (command === "dependencies" && flags.has("--init")) {
    process.stdout.write(`Baseline approvals written to ${writeBaselineApprovals(cwd, config)}\n`);
    return 0;
  }
  const names = checkNames(command);
  if (!names.every((name) => Object.hasOwn(CHECKS, name))) {
    console.error(`Unknown command '${command}'. Use: all, guard, ${Object.keys(CHECKS).join(", ")}.`);
    return 2;
  }
  const base = chooseBaseRef({ cliBase, envBase: process.env.FRAMEWORK_BASE_REF, configBase: config.baseRef });
  const needsBase = names.some((name) => NEEDS_BASE.has(name)) && !(command === "secrets" && flags.has("--all"));
  if (needsBase && !refExists(base, cwd)) {
    console.error(`Base ref '${base}' not found. Fetch it (checkout with fetch-depth: 0) or pass --base <ref>.`);
    return 2;
  }
  const agreed = loadAgreedConfig(cwd, base);
  if (agreed.pending) console.error(PENDING_NOTICE);
  const context = { cwd, base, config: agreed.config, proposedWorkflow: agreed.proposed.workflow, prBodyFile, all: flags.has("--all"), verifyRegistry: flags.has("--verify-registry") };
  const results = await Promise.all(names.map((name) => CHECKS[name](context)));
  return results.map(report).every(Boolean) ? 0 : 1;
}
