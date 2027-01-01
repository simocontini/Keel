#!/usr/bin/env node
/**
 * Release steps for the maintainer, in order (guide: docs/releasing.en.md).
 *
 *   node .github/scripts/release.mjs prepare <version>   align versions, changelog and notes
 *   node .github/scripts/release.mjs publish             create the tag and the GitHub release
 *   node .github/scripts/release.mjs starter             open the draft pull request in Keel-starter
 *   node .github/scripts/release.mjs verify              test the public install
 *
 * `prepare`, `publish` and `starter` only show what they would do. --yes does it.
 */
import path from "node:path";
import { parseArgs } from "node:util";
import { publish } from "./release/publish.mjs";
import { runCommand } from "./release/run.mjs";
import { updateStarter } from "./release/starter.mjs";
import { verifyPublicInstall } from "./release/verify.mjs";
import { applyChanges, currentVersion, installedTools, planPrepare } from "./release/versions.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const today = () => new Date().toISOString().slice(0, 10);

/** Each step returns its problems and the text to show. */
const STEPS = {
  prepare(yes, version = "") {
    const changes = planPrepare(ROOT, version, today());
    if (yes) applyChanges(ROOT, changes);
    const files = changes.map(({ file }) => `  ${file}`).join("\n");
    const next = yes ? "Now replace every TODO in the release notes, add the release to the roadmap in both READMEs and check the texts that name a tool version." : "Repeat with --yes to write them.";
    return { problems: [], message: `${yes ? "Written" : "Files to write"} for v${version}:\n${files}\n${next}` };
  },
  publish: (yes) => publish({ root: ROOT, run: runCommand, yes }),
  starter: (yes) => ({ problems: [], ...updateStarter({ version: currentVersion(ROOT), date: today(), tools: installedTools(ROOT), run: runCommand, yes }) }),
  verify() {
    const version = currentVersion(ROOT);
    return { problems: verifyPublicInstall({ root: ROOT, version, run: runCommand }), message: `v${version} installs with the command of the README and with 'keel new'.` };
  },
};

/** Runs one step and sets the exit code. */
function main() {
  const { values, positionals: [step, version] } = parseArgs({ allowPositionals: true, options: { yes: { type: "boolean", default: false } } });
  if (!Object.hasOwn(STEPS, step ?? "")) throw new Error(`Use: release.mjs <${Object.keys(STEPS).join("|")}> [version] [--yes]`);
  const { problems, message } = STEPS[step](values.yes, version);
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log(message);
}

try {
  main();
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exitCode = 1;
}
