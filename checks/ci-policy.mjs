/**
 * Check `ci-policy` (standard SEC-5): GitHub workflows follow least privilege,
 * use only reviewed actions pinned to full commit SHAs and keep the blocking gates.
 * The protected gates workflow must be the one shipped with Keel (ADR-0016).
 */
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parseDocument } from "yaml";
import { DEFAULT_CONFIG, readJson } from "./lib/config.mjs";
import { globToRegex } from "./lib/glob.mjs";
import { TEMPLATE_ENV } from "./project.mjs";
import { createResult } from "./result.mjs";

const PINNED_ACTION = /^([\w.-]+\/[\w.-]+)(?:\/[\w./-]+)?@([a-f0-9]{40})$/;
const DEFAULT_PR_TYPES = ["opened", "synchronize", "reopened"];
const SUPPORTED_BRANCH_PATTERN = /^[\w./*-]+$/u;
/** Variables that can hide changes from the gates, with the only value accepted for each. */
const FIXED_ENV = {
  [TEMPLATE_ENV]: "${{ github.event.repository.is_template }}",
  FRAMEWORK_BASE_REF: "${{ github.event.pull_request.base.sha || github.event.before }}",
};
const PROTECTED_WORKFLOW = "keel-gates.yml";
const FRAMEWORK_ROOT = path.resolve(import.meta.dirname, "..");
const PROTECTED_TEMPLATE = `templates/github/workflows/${PROTECTED_WORKFLOW}`;
/** The framework repository has no installed copy of itself, so it runs its own file. */
const OWN_GUARD = 'node ../trusted/bin/keel-check.mjs guard --base "$BASE_SHA"';
const INSTALLED_GUARD = '../trusted/node_modules/.bin/keel-check guard --base "$BASE_SHA"';

/**
 * Rejects variables that would switch a gate off: a template flag that does not come from GitHub's
 * repository metadata (DOC-12) and a base ref that hides the changes of the pull request.
 * @param {unknown} env `env` block of a workflow, job or step
 * @param {string} where location label
 * @param {string[]} errors collector
 */
function checkFixedEnv(env, where, errors) {
  if (!env || typeof env !== "object") return;
  for (const [name, value] of Object.entries(FIXED_ENV)) {
    if (Object.hasOwn(env, name) && String(env[name]).trim() !== value) errors.push(`${where}: ${name} must be exactly '${value}'.`);
  }
}

/**
 * Rejects a custom shell, which can ignore the exit code of every command.
 * @param {any} item workflow, job or step
 * @param {string} where location label
 * @param {string[]} errors collector
 */
function checkShell(item, where, errors) {
  const shell = item?.shell ?? item?.defaults?.run?.shell;
  if (shell !== undefined && shell !== "bash") errors.push(`${where}: use the default shell or 'bash', not '${shell}': a custom shell can ignore failures.`);
}

/**
 * Parses workflow YAML rejecting duplicate keys and aliases.
 * @param {string} source YAML text
 * @returns {any}
 */
export function parseWorkflow(source) {
  const doc = parseDocument(source, { uniqueKeys: true, merge: false });
  if (doc.errors.length > 0) throw new Error(`invalid YAML: ${doc.errors.map((error) => error.message).join("; ")}`);
  return doc.toJS({ maxAliasCount: 0 });
}

/**
 * Validates a `permissions` block: only `contents: read` is accepted.
 * @param {unknown} permissions block value
 * @param {string} where location label
 * @param {string[]} errors collector
 */
function checkPermissions(permissions, where, errors) {
  const isMap = permissions && typeof permissions === "object" && !Array.isArray(permissions);
  const entries = isMap ? Object.entries(permissions) : [];
  const isReadOnly = isMap && entries.every(([scope, mode]) => scope === "contents" && mode === "read");
  if (!isReadOnly) errors.push(`${where}: permissions must be exactly { contents: read }; request any extra scope through an ADR.`);
}

/**
 * Validates one `uses:` step against the approved pins.
 * @param {{ uses: string, with?: Record<string, unknown> }} step workflow step
 * @param {Record<string, { sha: string, version: string }>} pins approved pins
 * @param {string} where location label
 * @param {string[]} errors collector
 */
function checkAction(step, pins, where, errors) {
  const match = PINNED_ACTION.exec(step.uses);
  if (!match) return void errors.push(`${where}: '${step.uses}' must be a remote action pinned to a 40-char commit SHA.`);
  const [, repo, sha] = match;
  if (pins[repo]?.sha !== sha) return void errors.push(`${where}: '${step.uses}' is not in the approved pins file.`);
  if (repo !== "actions/checkout") return;
  const inputs = step.with ?? {};
  if (inputs["persist-credentials"] !== false) errors.push(`${where}: actions/checkout needs 'persist-credentials: false'.`);
  if (inputs["fetch-depth"] !== 0) errors.push(`${where}: actions/checkout needs 'fetch-depth: 0' (checks compare with the base ref).`);
}

/**
 * Validates action pins and failure handling for all steps in a job.
 * @param {any[]} steps workflow steps
 * @param {Record<string, { sha: string }>} pins approved pins
 * @param {string} where workflow and job label
 * @param {string[]} errors collector
 */
function checkSteps(steps, pins, where, errors) {
  for (const [index, step] of steps.entries()) {
    const location = `${where} step ${index + 1}`;
    if (step.uses !== undefined) checkAction(step, pins, location, errors);
    if (!isBlocking(step)) errors.push(`${location}: gates must block, remove continue-on-error.`);
    checkFixedEnv(step.env, location, errors);
    checkShell(step, location, errors);
  }
}

/**
 * Validates the jobs of a workflow.
 * @param {Record<string, any>} jobs workflow jobs
 * @param {Record<string, { sha: string }>} pins approved pins
 * @param {string} file workflow file label
 * @param {string[]} errors collector
 */
function checkJobs(jobs, pins, file, errors) {
  for (const [jobName, job] of Object.entries(jobs)) {
    const where = `${file} › ${jobName}`;
    if (job.uses !== undefined) errors.push(`${where}: reusable workflows must be reviewed and vendored, not called.`);
    if (job.secrets !== undefined) errors.push(`${where}: do not forward secrets to jobs.`);
    if (job.permissions !== undefined) checkPermissions(job.permissions, where, errors);
    if (!isBlocking(job)) errors.push(`${where}: gates must block, remove continue-on-error.`);
    checkFixedEnv(job.env, where, errors);
    checkShell(job, where, errors);
    checkSteps(job.steps ?? [], pins, where, errors);
  }
}

/**
 * Lists configured events in the supported workflow trigger syntaxes.
 * @param {unknown} on workflow trigger declaration
 * @returns {string[]}
 */
function eventNames(on) {
  if (Array.isArray(on)) return on;
  if (on && typeof on === "object") return Object.keys(on);
  return [String(on)];
}

/**
 * Validates one parsed workflow.
 * @param {any} workflow parsed workflow
 * @param {{ pins: Record<string, { sha: string }>, allowedEvents: string[] }} policy
 * @param {string} file workflow file label
 * @returns {string[]} errors
 */
export function checkWorkflow(workflow, policy, file) {
  const errors = [];
  checkPermissions(workflow?.permissions, `${file} (top level)`, errors);
  const events = eventNames(workflow?.on);
  const forbidden = events.filter((event) => !policy.allowedEvents.includes(event));
  if (forbidden.length > 0) errors.push(`${file}: events not allowed by policy: ${forbidden.join(", ")} (e.g. pull_request_target).`);
  checkFixedEnv(workflow?.env, `${file} (top level)`, errors);
  checkShell(workflow, `${file} (top level)`, errors);
  checkJobs(workflow?.jobs ?? {}, policy.pins, file, errors);
  return errors;
}

/**
 * Reduces the protected workflow to what must not change. Action versions are checked against the
 * approved pins instead.
 * @param {any} workflow parsed workflow
 * @param {boolean} own whether the project is the framework itself
 * @returns {any} comparable copy
 */
function protectedShape(workflow, own) {
  return JSON.parse(JSON.stringify(workflow), (key, value) => {
    if (key === "uses" && typeof value === "string") return value.split("@")[0];
    return own && key === "run" && value === OWN_GUARD ? INSTALLED_GUARD : value;
  });
}

/**
 * Validates the workflow that runs the gates from the default branch. It needs an event and a
 * permission the policy forbids elsewhere, so nothing else in it may differ from the shipped file.
 * A pull request that upgrades Keel brings the file of the new version: only its own CI, which runs
 * that version, can compare it, so here it becomes a warning for the reviewer.
 * @param {any} workflow parsed workflow
 * @param {Record<string, { sha: string }>} pins approved pins
 * @param {string} cwd repository root
 * @param {import("./result.mjs").CheckResult} result collector
 */
function checkProtectedWorkflow(workflow, pins, cwd, result) {
  const framework = readJson(path.join(FRAMEWORK_ROOT, "package.json"), {});
  const own = readJson(path.join(cwd, "package.json"), {}).name === framework.name;
  const shipped = parseWorkflow(fs.readFileSync(path.join(own ? cwd : FRAMEWORK_ROOT, PROTECTED_TEMPLATE), "utf8"));
  if (isDeepStrictEqual(protectedShape(workflow, own), protectedShape(shipped, own))) {
    for (const step of workflow.jobs.gates.steps.filter((item) => item.uses)) checkAction(step, pins, PROTECTED_WORKFLOW, result.errors);
    return;
  }
  const installed = readJson(path.join(cwd, ".framework/lock.json"), {}).framework ?? framework.version;
  if (installed !== framework.version) result.warnings.push(`${PROTECTED_WORKFLOW}: differs from Keel ${framework.version} because the branch installs Keel ${installed}. Compare it with the file of that version.`);
  else result.errors.push(`${PROTECTED_WORKFLOW}: must match the workflow shipped with Keel. Copy it from node_modules/@keel/ai-framework/${PROTECTED_TEMPLATE}.`);
}

/**
 * Checks that failures at a job or step are always propagated.
 * @param {Record<string, unknown>} item job or step
 * @returns {boolean}
 */
function isBlocking(item) {
  return item["continue-on-error"] === undefined || item["continue-on-error"] === false;
}

/**
 * Accepts the default and statically unconditional conditions on the success path.
 * @param {unknown} condition YAML condition
 * @returns {boolean}
 */
function runsOnSuccess(condition) {
  if (condition === undefined || condition === true) return true;
  if (typeof condition !== "string") return false;
  const value = condition.trim().replace(/^\$\{\{\s*(.*?)\s*\}\}$/, "$1");
  return /^(?:true|success\(\)|always\(\))$/i.test(value);
}

/**
 * Checks that a matrix job has a statically non-empty set of runners.
 * @param {any} matrix job matrix
 * @returns {boolean}
 */
function hasRunners(matrix) {
  if (matrix === undefined) return true;
  if (matrix === null || typeof matrix !== "object" || Array.isArray(matrix)) return false;
  const { include, exclude, ...axes } = matrix;
  const values = Object.values(axes);
  if (exclude !== undefined && (!Array.isArray(exclude) || exclude.length > 0)) return false;
  if (values.length === 0) return Array.isArray(include) && include.length > 0;
  return values.every((items) => Array.isArray(items) && items.length > 0);
}

/**
 * Checks that a job and its prerequisites are blocking and run on the success path.
 * @param {string} name job ID
 * @param {Record<string, any>} jobs workflow jobs
 * @param {Set<string>} [visiting] prerequisite chain
 * @returns {boolean}
 */
function effectiveJob(name, jobs, visiting = new Set()) {
  if (visiting.has(name) || !Object.hasOwn(jobs, name)) return false;
  const job = jobs[name];
  if (!job || !isBlocking(job) || !runsOnSuccess(job.if) || !hasRunners(job.strategy?.matrix)) return false;
  const needs = Array.isArray(job.needs) ? job.needs : [job.needs];
  if (job.needs === undefined) return true;
  const chain = new Set([...visiting, name]);
  return needs.every((id) => typeof id === "string" && effectiveJob(id, jobs, chain));
}

/**
 * Tests a supported GitHub branch filter, with single stars limited to one path segment.
 * @param {string} pattern branch filter without a negation prefix
 * @param {string} branch configured base branch
 * @returns {boolean | undefined} undefined when coverage cannot be established
 */
function matchesBranch(pattern, branch) {
  if (!SUPPORTED_BRANCH_PATTERN.test(pattern)) return undefined;
  if (pattern.split("/").some((part) => part.includes("**") && part !== "**")) return undefined;
  return globToRegex(pattern).test(branch);
}

/**
 * Checks ordered GitHub branch patterns against the configured base branch.
 * @param {unknown} patterns branch patterns
 * @param {string} branch configured base branch
 * @param {boolean} ignore whether the patterns are an exclusion list
 * @returns {boolean}
 */
function includesBranch(patterns, branch, ignore) {
  if (!Array.isArray(patterns) || patterns.length === 0) return false;
  let includes = ignore;
  for (const pattern of patterns) {
    if (typeof pattern !== "string") return false;
    const negated = pattern.startsWith("!");
    if (negated && ignore) return false;
    const matches = matchesBranch(negated ? pattern.slice(1) : pattern, branch);
    if (matches === undefined) return false;
    if (matches) includes = !ignore && !negated;
  }
  return includes;
}

/**
 * Checks branch coverage independently of any tag-only push triggers.
 * @param {Record<string, unknown> | null | undefined} filters event filters
 * @param {string} branch configured base branch
 * @param {string} event automatic event used for required gates
 * @returns {boolean}
 */
function coversBranch(filters, branch, event) {
  if (filters == null) return true;
  if (typeof filters !== "object" || Array.isArray(filters)) return false;
  const { branches, "branches-ignore": ignore, tags, "tags-ignore": ignoreTags } = filters;
  if (branches !== undefined && ignore !== undefined) return false;
  if (tags !== undefined && ignoreTags !== undefined) return false;
  if (event === "pull_request" && (tags !== undefined || ignoreTags !== undefined)) return false;
  if (branches !== undefined) return includesBranch(branches, branch, false);
  if (ignore !== undefined) return includesBranch(ignore, branch, true);
  return tags === undefined && ignoreTags === undefined;
}

/**
 * Finds required command coverage for the ordinary PR events or push-only CI.
 * @param {any} workflow parsed workflow
 * @param {string | undefined} event automatic event used for required gates
 * @param {string} branch configured base branch
 * @returns {boolean}
 */
function coversEvent(workflow, event, branch) {
  if (!event) return true;
  const triggers = workflow?.on;
  if (!eventNames(triggers).includes(event)) return false;
  const filters = triggers?.[event];
  if (filters?.paths !== undefined || filters?.["paths-ignore"] !== undefined) return false;
  if (!coversBranch(filters, branch, event)) return false;
  const types = filters?.types;
  return event !== "pull_request" || types === undefined || (Array.isArray(types) && DEFAULT_PR_TYPES.every((type) => types.includes(type)));
}

/**
 * Extracts a single command from a dedicated step, ignoring blank lines and static shell comments.
 * @param {unknown} run workflow run script
 * @returns {string[]}
 */
function dedicatedCommand(run) {
  if (typeof run !== "string" || run.includes("${{")) return [];
  const lines = run.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  return lines.length === 1 ? lines : [];
}

/**
 * Finds commands in blocking jobs and steps that run for ordinary CI events.
 * @param {any[]} workflows parsed workflows
 * @param {string} branch configured base branch
 * @returns {Set<string>}
 */
function effectiveRunCommands(workflows, branch) {
  const events = new Set(workflows.flatMap((workflow) => eventNames(workflow?.on)));
  const event = ["pull_request", "push"].find((candidate) => events.has(candidate));
  const steps = workflows.filter((workflow) => coversEvent(workflow, event, branch)).flatMap((workflow) => {
    const jobs = workflow?.jobs ?? {};
    return Object.entries(jobs)
      .filter(([name]) => effectiveJob(name, jobs))
      .flatMap(([, job]) => (job.steps ?? []).filter((step) => isBlocking(step) && runsOnSuccess(step.if)));
  });
  return new Set(steps.flatMap((step) => dedicatedCommand(step.run)));
}

/**
 * Extracts trimmed command lines from a collection of workflow steps.
 * @param {any[]} steps workflow steps
 * @returns {Set<string>}
 */
function stepCommands(steps) {
  return new Set(steps.flatMap((step) => String(step.run ?? "").split("\n").map((line) => line.trim())).filter(Boolean));
}

/**
 * Lists run commands of all workflows, one trimmed line each.
 * @param {any[]} workflows parsed workflows
 * @returns {Set<string>}
 */
export function runCommands(workflows) {
  const steps = workflows.flatMap((workflow) => Object.values(workflow?.jobs ?? {}).flatMap((job) => job.steps ?? []));
  return stepCommands(steps);
}

/**
 * Runs the ci-policy check.
 * @param {{ cwd: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkCiPolicy({ cwd, config }) {
  const result = createResult("ci-policy");
  const dir = path.join(cwd, config.ci.workflowsDir);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => /\.ya?ml$/.test(file)).sort() : [];
  if (files.length === 0) return { ...result, errors: [`No workflows found in ${config.ci.workflowsDir}: CI gates are mandatory.`] };
  const policy = { pins: readJson(path.join(cwd, config.ci.pinsFile), {}), allowedEvents: config.ci.allowedEvents };
  const workflows = [];
  for (const file of files) {
    try {
      const workflow = parseWorkflow(fs.readFileSync(path.join(dir, file), "utf8"));
      if (file === PROTECTED_WORKFLOW) checkProtectedWorkflow(workflow, policy.pins, cwd, result);
      else result.errors.push(...checkWorkflow(workflow, policy, file));
      workflows.push(workflow);
    } catch (error) {
      result.errors.push(`${file}: ${error.message}`);
    }
  }
  const branch = (config.baseRef ?? DEFAULT_CONFIG.baseRef).replace(/^(?:refs\/heads\/|refs\/remotes\/[^/]+\/|origin\/)/u, "");
  const commands = effectiveRunCommands(workflows, branch);
  const declared = runCommands(workflows);
  for (const command of config.ci.requiredCommands) {
    if (commands.has(command)) continue;
    if (!declared.has(command)) result.errors.push(`Required gate command missing from workflows: '${command}'.`);
    else result.errors.push(`Required gate command '${command}' needs a dedicated blocking, unconditional step and job for CI on base branch '${branch}'.`);
  }
  result.notes.push(`${files.length} workflow(s), ${config.ci.requiredCommands.length} required command(s) checked.`);
  return result;
}
