/**
 * Runs external commands. Every release step receives the runner, so tests need no network.
 */
import { spawnSync } from "node:child_process";

export const KEEL_REPO = "simocontini/Keel";

/** @typedef {{ status: number, stdout: string, stderr: string }} Outcome */
/** @typedef {(command: string, args: string[], options?: { cwd?: string, env?: Record<string, string> }) => Outcome} Runner */

/** @type {Runner} */
export function runCommand(command, args, { cwd, env } = {}) {
  const { status, stdout, stderr, error } = spawnSync(command, args, { cwd, env: { ...process.env, ...env }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return { status: status ?? 1, stdout: stdout ?? "", stderr: error?.message ?? stderr };
}

/**
 * Runs a command that must succeed.
 * @param {Runner} run command runner
 * @param {string} command executable
 * @param {string[]} args arguments
 * @param {{ cwd?: string, env?: Record<string, string> }} [options] folder and extra variables
 * @returns {string} trimmed output
 */
export function must(run, command, args, options) {
  const { status, stdout, stderr } = run(command, args, options);
  if (status !== 0) throw new Error(`'${[command, ...args].join(" ")}' failed: ${(stderr.trim() || stdout.trim()).slice(-2000)}`);
  return stdout.trim();
}

/**
 * Finds the commit of a published tag.
 * @param {Runner} run command runner
 * @param {string} version release version
 * @returns {string | undefined} commit SHA, or undefined when the tag does not exist
 */
export function tagCommit(run, version) {
  return must(run, "git", ["ls-remote", "--tags", `https://github.com/${KEEL_REPO}.git`, `refs/tags/v${version}`]).split(/\s/u)[0] || undefined;
}
