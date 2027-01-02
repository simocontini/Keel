/** `keel status`: version, drift and problems of a project, each with what to do about it. */
import { diagnose } from "../installer/diagnosis.mjs";
import { isBootstrapped } from "../installer/bootstrap.mjs";
import { FRAMEWORK_VERSION, readLock, verify } from "../installer/index.mjs";
import { inspectLayout } from "../installer/layout.mjs";
import { PROJECT_FILE, readProjectSettings } from "../installer/project.mjs";
import { recommendedSkillWarnings } from "../installer/recommended-skills.mjs";

/**
 * Runs `status`. Warnings go to stderr and do not change the result: only a project out of step fails.
 * @param {string} cwd project root
 * @returns {number} exit status
 */
export function runStatus(cwd) {
  const lock = readLock(cwd);
  if (lock === null) {
    console.log("Framework not installed. Run 'keel init' to install it.");
    return 1;
  }
  console.log(`Installed ${lock.framework} (running ${FRAMEWORK_VERSION}), profile ${lock.profile}, tools ${lock.tools.join(", ")}, gates ${lock.gates ? "on" : "off"}.`);
  for (const notice of recommendedSkillWarnings(cwd, lock.tools)) console.warn(`  i ${notice}`);
  if (!isBootstrapped(readProjectSettings(cwd))) console.warn(`  ! ${PROJECT_FILE} is missing: run the bootstrap-mvp skill before product work.`);
  for (const { problem, fix } of diagnose(cwd)) console.warn(`  ! ${problem}\n    → ${fix}`);
  const layout = inspectLayout(cwd, lock.profile);
  for (const directory of layout.unexpected) console.log(`  ! Unexpected layer ${directory}. Move its code to a folder of the directory map, or record the layer in an ADR.`);
  const errors = [...verify(cwd), ...layout.missing.map((directory) => `Missing directory ${directory}. Run 'keel init' to create the layout.`)];
  for (const error of errors) console.log(`  ✗ ${error}`);
  if (errors.length === 0) console.log("In sync. To read the rules on GitHub too: keel status --remote");
  return errors.length === 0 ? 0 : 1;
}

/**
 * Runs `status --remote`: the local status, then the rules of the default branch on GitHub.
 * @param {string} cwd project root
 * @returns {Promise<number>} exit status
 */
export async function runRemoteStatus(cwd) {
  const local = runStatus(cwd);
  const { gaps } = (await import("./protect.mjs")).reportProtection(cwd);
  if (gaps.length > 0) console.log("Run 'keel protect' to see the rules to apply.");
  return Math.max(local, gaps.length === 0 ? 0 : 1);
}
