/** `keel mutation`: prints the alterations to the changed calculations that no test noticed. */
import process from "node:process";
import { escapeAnnotation } from "../checks/cli.mjs";
import { loadAgreedConfig } from "../checks/lib/agreed-config.mjs";
import { loadConfig } from "../checks/lib/config.mjs";
import { chooseBaseRef, git, refExists } from "../checks/lib/git.mjs";
import { runMutation } from "../checks/mutation.mjs";

/**
 * Runs `keel mutation`.
 * @param {string} directory folder inside the repository
 * @param {string[]} args command options
 * @returns {number} 0 whatever the tests notice; other values mean that the command could not start
 */
export function runMutationCommand(directory, args) {
  const valid = args.length === 0 || (args.length === 2 && args[0] === "--base" && !args[1].startsWith("-"));
  if (!valid) throw new Error("Usage: keel mutation [--base <ref>]");
  const cwd = git(["rev-parse", "--show-toplevel"], directory);
  const base = chooseBaseRef({ cliBase: args[1], envBase: process.env.FRAMEWORK_BASE_REF, configBase: loadConfig(cwd).baseRef });
  if (!refExists(base, cwd)) throw new Error(`Base ref '${base}' not found. Fetch it or pass --base <ref>.`);
  const { status, notes, warnings } = runMutation({ cwd, base, config: loadAgreedConfig(cwd, base).config });
  for (const note of notes) console.log(note);
  for (const { text, file, line } of warnings) console.log(`  ! ${file ? `${file}:${line} ` : ""}${text}`);
  if (process.env.GITHUB_ACTIONS === "true") {
    for (const { text, file, line } of warnings) console.log(`::warning ${file ? `file=${escapeProperty(file)},line=${line},` : ""}title=Keel mutation::${escapeAnnotation(text)}`);
  }
  if (warnings.some(({ file }) => file)) console.log("Add an assertion that fails with the altered code, or explain in the pull request why the two versions behave the same.");
  return status;
}

/**
 * Escapes a property of a GitHub workflow command.
 * @param {string} text property value
 * @returns {string}
 */
function escapeProperty(text) {
  return escapeAnnotation(text).replaceAll(":", "%3A").replaceAll(",", "%2C");
}
