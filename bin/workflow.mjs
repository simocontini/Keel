import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadAgreedConfig, PENDING_NOTICE } from "../checks/lib/agreed-config.mjs";
import { loadConfig, readJson } from "../checks/lib/config.mjs";
import { chooseBaseRef, git } from "../checks/lib/git.mjs";
import { workflowPolicy } from "../checks/lib/workflow.mjs";

/** Only launch a known manager, never a command from a config field. */
function packageManager(cwd, manifest) {
  const name = manifest.packageManager?.split("@")[0];
  if (name && !["npm", "pnpm", "yarn"].includes(name)) throw new Error("Unsupported package manager. Follow verify-done manually.");
  if (name) return name;
  if (fs.existsSync(path.join(cwd, "yarn.lock"))) return "yarn";
  if (fs.existsSync(path.join(cwd, "package-lock.json"))) return "npm";
  return "pnpm";
}

/** Run the declared project checks in order. A failure prevents every later step. */
function runScripts(cwd) {
  const manifest = readJson(path.join(cwd, "package.json"), {});
  const manager = packageManager(cwd, manifest);
  for (const script of ["typecheck", "lint", "test", "build", "verify:runtime"]) {
    if (!Object.hasOwn(manifest.scripts ?? {}, script)) {
      console.log(`Undeclared: ${script}`);
      continue;
    }
    console.log(`Running ${manager} run ${script}`);
    const result = spawnSync(manager, ["run", script], { cwd, stdio: "inherit", shell: process.platform === "win32" });
    if (result.error) throw result.error;
    if (result.status !== 0) return false;
  }
  return true;
}

/** Require a clean worktree and resolve both ends of the diff to commits. */
function snapshot(cwd, base) {
  if (git(["status", "--porcelain", "--untracked-files=normal"], cwd)) throw new Error("A clean working tree is required. Review changes and rerun.");
  const resolve = (ref) => git(["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"], cwd);
  return { head: resolve("HEAD"), base: resolve(base) };
}

/** Discard stale evidence even when a tool moved HEAD without changing the files. */
function checkSnapshot(cwd, base, expected) {
  const current = snapshot(cwd, base);
  if (current.head !== expected.head || current.base !== expected.base) throw new Error("HEAD or the base changed. Rerun verification.");
}

/** The policy reviewed on the target branch: a branch cannot raise its own autonomy (ADR-0012). */
function agreedPolicy(cwd, configBase) {
  const base = chooseBaseRef({ envBase: process.env.FRAMEWORK_BASE_REF, configBase });
  const { config, pending } = loadAgreedConfig(cwd, base);
  if (pending) console.error(PENDING_NOTICE);
  return workflowPolicy(config.workflow);
}

/**
 * Print the effective policy or verify a clean commit. No push, merge or deployment.
 * @param {string} cwd project root
 * @param {string[]} args CLI arguments following workflow
 * @returns {Promise<number>} exit code
 */
export async function runWorkflow(cwd, args) {
  const config = loadConfig(cwd);
  workflowPolicy(config.workflow);
  if (args.length === 0) {
    const policy = agreedPolicy(cwd, config.baseRef);
    console.log(JSON.stringify(policy));
    return 0;
  }
  const withBase = args.length === 3 && args[1] === "--base" && args[2] && !args[2].startsWith("-");
  if (args[0] !== "ready" || (args.length !== 1 && !withBase)) throw new Error("Usage: keel workflow [ready [--base <ref>]]");
  if (git(["rev-parse", "--show-prefix"], cwd)) throw new Error("Run workflow ready from the repository root.");
  const base = chooseBaseRef({ cliBase: args[2], envBase: process.env.FRAMEWORK_BASE_REF, configBase: config.baseRef });
  const expected = snapshot(cwd, base);
  if (expected.base === expected.head) throw new Error("Choose a base commit different from HEAD.");
  if (!runScripts(cwd)) return 1;
  checkSnapshot(cwd, base, expected);
  const { runChecks } = await import("../checks/cli.mjs");
  const result = await runChecks(["all", "--base", expected.base]);
  if (result !== 0) return result;
  checkSnapshot(cwd, base, expected);
  console.log(`Local checks passed at ${expected.head} against ${expected.base}. Confirm criteria, runtime evidence, CI and human review separately.`);
  return 0;
}
