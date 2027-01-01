/**
 * Rules of the default branch on GitHub (GIT-1): what `workflow.review` needs, what is active and
 * what is missing. Everything goes through the GitHub CLI, with the rights of the person signed in.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseWorkflow } from "../checks/ci-policy.mjs";
import { workflowPolicy } from "../checks/lib/workflow.mjs";
import { ownerNotice } from "./owners.mjs";
import { readProjectSettings } from "./project.mjs";

const RULESET_NAME = "Keel: protected default branch";
const GATES_FILE = ".github/workflows/keel-gates.yml";
const GATES_STATUS = "Keel gates";
const TEAM_FLAGS = {
  require_code_owner_review: "code owner review",
  dismiss_stale_reviews_on_push: "a new approval after a new commit",
  require_last_push_approval: "approval by someone other than the last author",
};

/**
 * Runs the GitHub CLI.
 * @param {string[]} args arguments
 * @param {string} [input] request body
 * @returns {{ status: number | null, stdout: string, stderr: string }}
 */
export function runGh(args, input) {
  const result = spawnSync("gh", args, { encoding: "utf8", input });
  if (result.error) throw new Error("This command needs the GitHub CLI: install it from https://cli.github.com and run 'gh auth login'.");
  return result;
}

/**
 * Calls the GitHub API.
 * @param {typeof runGh} gh runner
 * @param {string} url endpoint
 * @param {{ method?: string, body?: object, optional?: boolean }} [options] request; `optional` returns null on 404
 * @returns {any} parsed answer
 */
function api(gh, url, { method, body, optional = false } = {}) {
  const change = method ? ["--method", method, "--input", "-"] : [];
  const { status, stdout, stderr } = gh(["api", ...change, url], body && JSON.stringify(body));
  if (status === 0) return JSON.parse(stdout);
  if (optional && /HTTP 404/u.test(stderr)) return null;
  if (/upgrade to github/iu.test(stderr)) {
    throw new Error("GitHub does not protect branches in this repository on its current plan: CI warns but cannot block a merge. Make the repository public or upgrade the plan. Until then, merge only when every check is green.");
  }
  throw new Error(`GitHub did not answer as expected: ${stderr.trim()}`);
}

/**
 * Lists the checks a pull request must pass: the jobs that run a required command, plus the
 * protected gates. A job that does not report on every pull request would block merges forever.
 * @param {string} cwd project root
 * @param {typeof import("../checks/lib/config.mjs").DEFAULT_CONFIG} config settings in force
 * @returns {{ checks: string[], notes: string[] }}
 */
export function requiredChecks(cwd, config) {
  const dir = path.join(cwd, config.ci.workflowsDir);
  const commands = new Set(config.ci.requiredCommands);
  const [checks, notes] = [new Set(), []];
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => /\.ya?ml$/u.test(file)).sort() : [];
  for (const file of files) {
    const workflow = parseWorkflow(fs.readFileSync(path.join(dir, file), "utf8"));
    const jobs = Object.entries(workflow?.jobs ?? {}).filter(([, job]) => job.steps?.some((step) => commands.has(step.run?.trim())));
    for (const [id, job] of jobs) {
      if (reportsAlways(workflow, job)) checks.add(job.name ?? id);
      else notes.push(`${file} › ${id} does not report one fixed name on every pull request: add it to the rules by hand if it must block.`);
    }
  }
  if (fs.existsSync(path.join(cwd, GATES_FILE))) checks.add(GATES_STATUS);
  return { checks: [...checks], notes };
}

/**
 * Tells whether a job reports the same check name on every pull request.
 * @param {any} workflow parsed workflow
 * @param {any} job parsed job
 * @returns {boolean}
 */
function reportsAlways(workflow, job) {
  const events = workflow.on;
  const names = typeof events === "string" ? [events] : Array.isArray(events) ? events : Object.keys(events ?? {});
  const filter = events?.pull_request ?? {};
  const filtered = ["paths", "paths-ignore", "branches", "branches-ignore"].some((key) => key in filter);
  return names.includes("pull_request") && !filtered && !job.strategy?.matrix && !String(job.name ?? "").includes("${{");
}

/**
 * Builds the ruleset for a review mode.
 * @param {"solo" | "team"} review who decides on a pull request
 * @param {string[]} checks required checks
 * @returns {{ name: string, rules: { type: string, parameters?: any }[] }} body for the GitHub API
 */
export function buildRuleset(review, checks) {
  const team = review === "team";
  const flags = Object.fromEntries(Object.keys(TEAM_FLAGS).map((flag) => [flag, team]));
  const rules = [
    { type: "deletion" },
    { type: "non_fast_forward" },
    { type: "pull_request", parameters: { required_approving_review_count: team ? 1 : 0, ...flags, required_review_thread_resolution: false } },
  ];
  // GitHub refuses an empty list of checks.
  if (checks.length > 0) {
    rules.push({ type: "required_status_checks", parameters: { strict_required_status_checks_policy: false, required_status_checks: checks.map((context) => ({ context })) } });
  }
  return { name: RULESET_NAME, target: "branch", enforcement: "active", conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } }, rules };
}

/**
 * Collects the names of the checks some rules require.
 * @param {{ type: string, parameters?: any }[]} rules rules
 * @returns {string[]}
 */
function checkNames(rules) {
  return rules.filter((rule) => rule.type === "required_status_checks").flatMap((rule) => rule.parameters.required_status_checks.map((item) => item.context));
}

/**
 * Compares the active rules with those the review mode needs.
 * @param {"solo" | "team"} review who decides on a pull request
 * @param {string[]} checks required checks
 * @param {{ type: string, parameters?: any }[]} active rules GitHub applies to the branch
 * @returns {string[]} one line per gap
 */
export function findGaps(review, checks, active) {
  const types = new Set(active.map((rule) => rule.type));
  const pull = active.filter((rule) => rule.type === "pull_request").map((rule) => rule.parameters);
  const approvals = Math.max(0, ...pull.map((parameters) => parameters.required_approving_review_count));
  const gaps = [];
  if (!types.has("pull_request")) gaps.push("Changes can reach the branch without a pull request.");
  if (review === "team" && approvals < 1) gaps.push("No approval by another person is required.");
  if (review === "solo" && approvals > 0) gaps.push("An approval is required, but GitHub does not let you approve your own pull request. Working alone, remove it or set workflow.review to team.");
  for (const [flag, meaning] of Object.entries(TEAM_FLAGS)) {
    if (review === "team" && !pull.some((parameters) => parameters[flag])) gaps.push(`Not required: ${meaning}.`);
  }
  const names = new Set(checkNames(active));
  const missing = checks.filter((name) => !names.has(name));
  if (missing.length > 0) gaps.push(`Checks that do not block the merge yet: ${missing.join(", ")}.`);
  if (!types.has("non_fast_forward")) gaps.push("A force push can rewrite the branch.");
  if (!types.has("deletion")) gaps.push("The branch can be deleted.");
  return gaps;
}

/**
 * Reads the repository on GitHub and prepares the rules it needs. Changes nothing.
 * @param {{ cwd: string, config: typeof import("../checks/lib/config.mjs").DEFAULT_CONFIG, gh?: typeof runGh }} context project, settings in force and runner
 * @returns {{ repository: string, branch: string, admin: boolean, review: "solo" | "team", gaps: string[], notes: string[], ownerProblem: string | null, existing: any, ruleset: any }}
 */
export function inspectProtection({ cwd, config, gh = runGh }) {
  const { review } = workflowPolicy(config.workflow);
  const { full_name: repository, default_branch: branch, permissions } = api(gh, "repos/{owner}/{repo}");
  const active = api(gh, `repos/${repository}/rules/branches/${encodeURIComponent(branch)}?per_page=100`);
  const { checks: wanted, notes } = requiredChecks(cwd, config);
  const waiting = wanted.includes(GATES_STATUS) && api(gh, `repos/${repository}/contents/${GATES_FILE}?ref=${encodeURIComponent(branch)}`, { optional: true }) === null;
  const checks = waiting ? wanted.filter((name) => name !== GATES_STATUS) : wanted;
  if (waiting) notes.push(`${GATES_FILE} is not on ${branch} yet: merge it, then run this command again to require '${GATES_STATUS}'.`);
  if (active.length === 0 && api(gh, `repos/${repository}/branches/${encodeURIComponent(branch)}`).protected) notes.push("The branch has a classic protection rule. This command reads and writes rulesets only.");
  const summary = api(gh, `repos/${repository}/rulesets?includes_parents=false&per_page=100`).find((item) => item.name === RULESET_NAME);
  const existing = summary ? api(gh, `repos/${repository}/rulesets/${summary.id}`) : null;
  const ruleset = buildRuleset(review, [...new Set([...checks, ...checkNames(existing?.rules ?? [])])]);
  if (existing?.bypass_actors) ruleset.bypass_actors = existing.bypass_actors;
  const ownerProblem = review === "team" ? ownerNotice(cwd, readProjectSettings(cwd)) : null;
  return { repository, branch, admin: Boolean(permissions?.admin), review, gaps: findGaps(review, checks, active), notes, ownerProblem, existing, ruleset };
}

/**
 * Creates or updates the Keel ruleset.
 * @param {ReturnType<typeof inspectProtection>} state result of the inspection
 * @param {typeof runGh} [gh] runner
 */
export function applyProtection({ repository, admin, ownerProblem, existing, ruleset }, gh = runGh) {
  if (!admin) throw new Error(`Only an administrator of ${repository} can change its rules.`);
  if (ownerProblem) throw new Error(ownerProblem);
  const url = `repos/${repository}/rulesets`;
  if (existing) api(gh, `${url}/${existing.id}`, { method: "PUT", body: ruleset });
  else api(gh, url, { method: "POST", body: ruleset });
}
