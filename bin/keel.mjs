#!/usr/bin/env node
/**
 * Keel: installs and refreshes the framework in a project.
 *
 *   keel new [--ref <branch|tag|commit>] [--no-install]
 *                              copy the Keel starter into an empty folder, then follow its AGENTS.md
 *   keel init [--tools claude,codex,replit,cursor,copilot] [--profile ts-fullstack] [--blueprints a,b] [--no-gates] [--force] [--dry-run]
 *   keel bootstrap --name <name> --summary <text> [--design keel-admin-ui|custom] [--accent #hex] [--logo <path>]
 *                 [--assistant yes|no] [--locale it-tu|it-lei|en] [--source <path>] [--owner <@user|@org/team>] [--review solo|team] [--tools a,b] [--force] [--dry-run]
 *                              start a product: install the framework and record choices in .framework/project.json
 *   keel add <blueprint>[,<blueprint>] [--force] [--dry-run]   add blueprints to an installed project
 *   keel sync [--dry-run] [--from <version>]   rewrite managed files from the installed framework version and, after an
 *                              upgrade, list what to do by hand; --from lists it again from that version
 *   keel workflow [ready [--base <ref>]]   print the policy or run local verification on a clean commit
 *   keel status [--remote]      show installed version, tools and drift; --remote also reads the rules on GitHub
 *   keel protect [--yes]        show the GitHub rules main needs for workflow.review; --yes applies them
 *   keel codegen [--check]      generate or verify OpenAPI artifacts
 *   keel mutation [--base <ref>]   alter the changed calculations and report what no test notices; never fails for it
 *   keel check <name>          run one or all framework checks
 *   keel blueprints             list available blueprints
 *
 * --no-gates skips lint/CI/dependency files (adoption on a project whose CI is not ready yet).
 * --force overwrites selected project-owned templates. Package manifests keep existing values.
 */
import { spawnSync } from "node:child_process";
import process from "node:process";
import { recommendedSkillWarnings } from "../installer/recommended-skills.mjs";
import { bootstrapProject, isBootstrapped } from "../installer/bootstrap.mjs";
import { createFromStarter, NEXT_STEPS, STARTER_REPO } from "../installer/create.mjs";
import { inspectLayout } from "../installer/layout.mjs";
import { ownerNotice } from "../installer/owners.mjs";
import { pendingDesignNotice, PROJECT_FILE, readProjectSettings } from "../installer/project.mjs";
import { FRAMEWORK_VERSION, install, listBlueprints, listUpgradeSteps, readLock, verify } from "../installer/index.mjs";

/**
 * Parses CLI flags of the form --name value and --flag.
 * @param {string[]} args arguments after the command
 * @returns {Record<string, string | boolean>}
 */
function parseFlags(args) {
  const flags = {};
  for (let index = 0; index < args.length; index += 1) {
    const name = args[index].replace(/^--/, "");
    const value = args[index + 1];
    const hasValue = value !== undefined && !value.startsWith("--");
    flags[name] = hasValue ? value : true;
    if (hasValue) index += 1;
  }
  return flags;
}

/**
 * Prints the install log grouped by action.
 * @param {{ path: string, action: string, conflicts?: string[] }[]} log actions performed
 * @param {boolean} dryRun whether files were actually written
 */
function printLog(log, dryRun) {
  const changed = log.filter((item) => item.action !== "unchanged");
  for (const item of changed) console.log(`${dryRun ? "would be " : ""}${item.action.padEnd(9)} ${item.path}`);
  for (const item of log) {
    for (const key of item.conflicts ?? []) console.warn(`Conflict in ${item.path} (${key}). Keeping the existing value.`);
  }
  console.log(`${changed.length} file(s) ${dryRun ? "to change" : "changed"}, ${log.length - changed.length} unchanged. Framework ${FRAMEWORK_VERSION}.`);
}

/**
 * Splits a comma-separated flag value.
 * @param {string | boolean | undefined} value flag value
 * @returns {string[] | undefined}
 */
function listFlag(value) {
  return typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : undefined;
}

/**
 * Runs `new`: copies the starter into the current folder and installs its dependencies.
 * @param {string} cwd empty target folder
 * @param {Record<string, string | boolean>} flags parsed flags
 * @returns {Promise<number>}
 */
async function runNew(cwd, flags) {
  const ref = stringFlag(flags, "ref") ?? "main";
  const entries = await createFromStarter(cwd, { ref });
  console.log(`Copied ${STARTER_REPO}@${ref} into ${cwd} (${entries.length} top-level entries).`);
  if (!flags["no-install"]) {
    const result = spawnSync("pnpm", ["install"], { cwd, stdio: "inherit", shell: process.platform === "win32" });
    if (result.status !== 0) console.warn("pnpm install did not complete: install pnpm 10 (for example 'corepack enable') and run it again.");
  }
  console.log(NEXT_STEPS);
  return 0;
}

/**
 * Runs `init`.
 * @param {string} cwd project root
 * @param {Record<string, string | boolean>} flags parsed flags
 * @returns {number}
 */
function runInit(cwd, flags) {
  const profile = typeof flags.profile === "string" ? flags.profile : undefined;
  const options = { tools: listFlag(flags.tools), profile, blueprints: listFlag(flags.blueprints), gates: !flags["no-gates"] };
  const log = install(cwd, { ...options, force: Boolean(flags.force), dryRun: Boolean(flags["dry-run"]) });
  printLog(log, Boolean(flags["dry-run"]));
  if (!flags["dry-run"]) console.log("Next: fill AGENTS.md, review the diff, run 'keel-check all', commit.");
  return 0;
}

/**
 * Converts a yes/no flag to a boolean.
 * @param {string | boolean | undefined} value flag value
 * @returns {boolean | undefined}
 */
function yesNoFlag(value) {
  if (value === undefined) return undefined;
  if (value === true || value === "yes") return true;
  if (value === "no") return false;
  throw new Error("--assistant takes yes or no.");
}

/**
 * Reads an optional string flag and rejects a flag given without a value.
 * @param {Record<string, string | boolean>} flags parsed flags
 * @param {string} name flag name
 * @returns {string | undefined}
 */
function stringFlag(flags, name) {
  const value = flags[name];
  if (value === true) throw new Error(`--${name} needs a value.`);
  return value;
}

/**
 * Runs `bootstrap`.
 * @param {string} cwd project root
 * @param {Record<string, string | boolean>} flags parsed flags
 * @returns {number}
 */
function runBootstrap(cwd, flags) {
  const answers = {
    name: stringFlag(flags, "name"),
    summary: stringFlag(flags, "summary"),
    design: stringFlag(flags, "design"),
    accent: stringFlag(flags, "accent"),
    logo: stringFlag(flags, "logo"),
    assistant: yesNoFlag(flags.assistant),
    locale: stringFlag(flags, "locale"),
    source: stringFlag(flags, "source"),
    owner: stringFlag(flags, "owner"),
    review: stringFlag(flags, "review"),
    force: Boolean(flags.force),
  };
  const dryRun = Boolean(flags["dry-run"]);
  const { log } = bootstrapProject(cwd, answers, { tools: listFlag(flags.tools), dryRun });
  printLog(log, dryRun);
  if (!dryRun) console.log("Next: run 'keel status', install dependencies, then the checks listed in AGENTS.md.");
  return 0;
}

/**
 * Runs `sync` with the settings recorded in the lock file and lists the steps of an upgrade.
 * @param {string} cwd project root
 * @param {Record<string, string | boolean>} flags parsed flags
 * @returns {number}
 */
function runSync(cwd, flags) {
  const lock = readLock(cwd);
  if (lock === null) {
    console.error("Framework not installed here: run 'keel init' first.");
    return 2;
  }
  const steps = listUpgradeSteps(cwd, lock, stringFlag(flags, "from"));
  printLog(install(cwd, { ...lock, applyBlueprints: [], dryRun: Boolean(flags["dry-run"]) }), Boolean(flags["dry-run"]));
  for (const line of steps) console.log(line);
  return 0;
}

/**
 * Runs `add`: installs more blueprints with the settings recorded in the lock file.
 * @param {string} cwd project root
 * @param {string | undefined} names comma-separated blueprint names
 * @param {Record<string, string | boolean>} flags parsed flags
 * @returns {number}
 */
function runAdd(cwd, names, flags) {
  const lock = readLock(cwd);
  if (lock === null || !names) {
    console.error(lock === null ? "Framework not installed here: run 'keel init' first." : "Usage: keel add <blueprint>[,<blueprint>]");
    return 2;
  }
  const applyBlueprints = listFlag(names);
  const blueprints = [...(lock.blueprints ?? []), ...applyBlueprints];
  printLog(install(cwd, { ...lock, blueprints, applyBlueprints, force: Boolean(flags.force), dryRun: Boolean(flags["dry-run"]) }), Boolean(flags["dry-run"]));
  return 0;
}

/**
 * Runs `blueprints`: prints the available blueprints.
 * @returns {number}
 */
function runListBlueprints() {
  for (const { name, description } of listBlueprints()) console.log(`${name.padEnd(24)} ${description}`);
  return 0;
}

/**
 * Runs `status`.
 * @param {string} cwd project root
 * @returns {number}
 */
function runStatus(cwd) {
  const lock = readLock(cwd);
  if (lock === null) {
    console.log("Framework not installed.");
    return 1;
  }
  console.log(`Installed ${lock.framework} (running ${FRAMEWORK_VERSION}), profile ${lock.profile}, tools ${lock.tools.join(", ")}, gates ${lock.gates ? "on" : "off"}.`);
  for (const notice of recommendedSkillWarnings(cwd, lock.tools)) console.warn(`  i ${notice}`);
  const settings = readProjectSettings(cwd);
  if (!isBootstrapped(settings)) console.warn(`  ! ${PROJECT_FILE} is missing: run the bootstrap-mvp skill before product work.`);
  const notices = [pendingDesignNotice(settings), isBootstrapped(settings) ? ownerNotice(cwd, settings) : null];
  for (const notice of notices.filter(Boolean)) console.warn(`  ! ${notice}`);
  const layout = inspectLayout(cwd, lock.profile);
  for (const directory of layout.unexpected) console.log(`  ! Unexpected layer ${directory}`);
  const errors = [...verify(cwd), ...layout.missing.map((directory) => `Missing directory ${directory}. Run 'keel init' to create the layout.`)];
  for (const error of errors) console.log(`  ✗ ${error}`);
  if (errors.length === 0) console.log("In sync.");
  return errors.length === 0 ? 0 : 1;
}

/**
 * Runs `status --remote`: the local status, then the rules of the default branch on GitHub.
 * @param {string} cwd project root
 * @returns {Promise<number>} exit status
 */
async function runRemoteStatus(cwd) {
  const local = runStatus(cwd);
  const { gaps } = (await import("./protect.mjs")).reportProtection(cwd);
  if (gaps.length > 0) console.log("Run 'keel protect' to see the rules to apply.");
  return Math.max(local, gaps.length === 0 ? 0 : 1);
}

/**
 * Generates or verifies the project contract without changing application code.
 * @param {string} cwd project root
 * @param {string[]} args command options
 * @returns {Promise<number>} exit status
 */
async function runCodegen(cwd, args) {
  if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) throw new Error("Usage: keel codegen [--check]");
  const { syncContract } = await import("../api/files.mjs");
  const check = args[0] === "--check";
  const count = await syncContract(cwd, { check });
  console.log(`${count} OpenAPI artifact(s) ${check ? "verified" : "generated"}.`);
  return 0;
}

/**
 * Entry point.
 * @returns {Promise<number>} exit code
 */
async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const cwd = process.cwd();
  const flags = parseFlags(rest);
  try {
    if (command === "new") return await runNew(cwd, flags);
    if (command === "init") return runInit(cwd, flags);
    if (command === "bootstrap") return runBootstrap(cwd, flags);
    if (command === "add") return runAdd(cwd, rest[0], parseFlags(rest.slice(1)));
    if (command === "blueprints") return runListBlueprints();
    if (command === "sync") return runSync(cwd, flags);
    if (command === "status") return flags.remote ? await runRemoteStatus(cwd) : runStatus(cwd);
    if (command === "protect") return (await import("./protect.mjs")).runProtect(cwd, rest);
    if (command === "codegen") return await runCodegen(cwd, rest);
    if (command === "workflow") return await (await import("./workflow.mjs")).runWorkflow(cwd, rest);
    if (command === "mutation") return (await import("./mutation.mjs")).runMutationCommand(cwd, rest);
    if (command === "check") return await (await import("../checks/cli.mjs")).runChecks(rest);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  console.error("Usage: Keel <new|init|bootstrap|add|sync|status|protect|workflow|blueprints|codegen|mutation|check> [options]");
  return 2;
}

process.exitCode = await main();
