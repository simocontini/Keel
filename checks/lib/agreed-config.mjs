/**
 * Resolves the gate settings a branch must respect: the reviewed ones at its merge base, not the
 * ones it proposes. Otherwise a pull request could switch off its own checks (ADR-0012).
 */
import { isDeepStrictEqual } from "node:util";
import { CONFIG_FILE, loadConfig, mergeConfig } from "./config.mjs";
import { git, refExists, showFile } from "./git.mjs";

/** Shown when the branch proposes settings that are not in force yet. */
export const PENDING_NOTICE = `Note: this branch changes ${CONFIG_FILE}. The change takes effect after the merge; the settings of the target branch apply here.`;

/**
 * Reads the settings committed at the merge base.
 * @param {string} cwd repository root
 * @param {string} base base ref
 * @returns {object | null} parsed settings; null without a base, a file or valid JSON there
 */
function readAgreed(cwd, base) {
  if (!refExists(base, cwd)) return null;
  try {
    return JSON.parse(showFile(git(["merge-base", base, "HEAD"], cwd), CONFIG_FILE, cwd));
  } catch {
    // Unrelated histories or broken JSON on the target branch: the working copy is the only usable source.
    return null;
  }
}

/**
 * Loads the settings in force for the current branch.
 * @param {string} cwd repository root
 * @param {string} base base ref
 * @returns {{ config: typeof import("./config.mjs").DEFAULT_CONFIG, proposed: typeof import("./config.mjs").DEFAULT_CONFIG, pending: boolean }}
 * settings in force, settings in the working copy, and whether they differ
 */
export function loadAgreedConfig(cwd, base) {
  const proposed = loadConfig(cwd);
  const agreed = readAgreed(cwd, base);
  if (agreed === null) return { config: proposed, proposed, pending: false };
  const config = mergeConfig(agreed);
  return { config, proposed, pending: !isDeepStrictEqual(config, proposed) };
}
