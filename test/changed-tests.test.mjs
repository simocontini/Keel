import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG } from "../checks/lib/config.mjs";
import { readLineCoverage } from "../checks/lib/lcov.mjs";
import { checkTests, readTestWaiver } from "../checks/tests.mjs";
import { createRepo } from "./helpers.mjs";

const FILE = "apps/api/src/services/save-note.ts";
const TEST = "apps/api/src/services/save-note.test.ts";
const SOURCE = "export const title = 'note';\n";
const CLI = fileURLToPath(new URL("../bin/keel.mjs", import.meta.url));

/** Creates line data for the source with the given executed and unexecuted lines. */
function coverageFor(file, hits) {
  return `SF:${file}\n${hits.map((hit, index) => `DA:${index + 1},${hit}`).join("\n")}\nend_of_record\n`;
}

/** Checks a test repository with optional test mapping and coverage policy. */
function run(repo, options = {}, prBodyFile) {
  return checkTests({
    cwd: repo.dir,
    base: repo.base,
    config: { ...DEFAULT_CONFIG, tests: { ...DEFAULT_CONFIG.tests, ...options } },
    prBodyFile,
  });
}

describe("changed tests gate", () => {
  it("only compares eligible committed source files", () => {
    const repo = createRepo({ [FILE]: SOURCE });
    repo.write({ [TEST]: "export {};\n", "docs/features/notes.md": "# Notes\n" });
    repo.commit("Update notes documentation and tests");
    assert.deepEqual(run(repo).errors, []);
  });

  it("rejects unrelated tests and missing coverage for a changed service", () => {
    const repo = createRepo();
    repo.write({ [FILE]: SOURCE, "apps/web/src/features/notes/unrelated.test.ts": "export {};\n" });
    repo.commit("Add the note service");
    assert.deepEqual(run(repo).errors, [
      `Add or change a corresponding test for ${FILE}.`,
      "Missing coverage report coverage/lcov.info. Run the test suite with LCOV output first.",
    ]);
  });

  it("accepts a corresponding test and applies the threshold separately per file", () => {
    const repo = createRepo();
    repo.write({
      [FILE]: SOURCE,
      [TEST]: "export {};\n",
      "coverage/lcov.info": coverageFor(FILE, [1, 1, 1, 1, 0]),
    });
    repo.commit("Add and cover the note service");
    assert.deepEqual(run(repo).errors, []);
    assert.deepEqual(run(repo, { minLineCoverage: 81 }).errors, [`${FILE} has 80.0% line coverage. Required: 81%.`]);
    assert.match(run(repo, { minLineCoverage: 0 }).errors.join(), /percentage greater than 0/);
  });

  it("allows explicit suite mappings and fails when the per-file record is absent", () => {
    const repo = createRepo();
    const suite = "apps/api/src/routes/notes.integration.test.ts";
    repo.write({ [FILE]: SOURCE, [suite]: "export {};\n", "coverage/report.info": coverageFor(TEST, [1]) });
    repo.commit("Exercise the service in the HTTP suite");
    const options = { coverageReport: "coverage/report.info", mappings: [{ source: FILE, tests: [suite] }] };
    assert.deepEqual(run(repo, options).errors, [`No executable line coverage reported for ${FILE}.`]);
    repo.write({ "coverage/report.info": coverageFor(path.join(repo.dir, FILE), [1, 1]) });
    assert.deepEqual(run(repo, options).errors, []);
  });

  it("accepts visible PR waivers and rejects placeholders, templates and fenced examples", () => {
    assert.equal(readTestWaiver("Tests-Waiver: Generated adapter moved without behavioural changes"), "Generated adapter moved without behavioural changes");
    for (const body of ["Tests-Waiver: <reason>", "<!-- Tests-Waiver: boilerplate -->", "```\nTests-Waiver: shell example\n```"]) {
      assert.equal(readTestWaiver(body), undefined);
    }
    const repo = createRepo();
    repo.write({ [FILE]: SOURCE, "body.md": "Tests-Waiver: Mechanical relocation already exercised by the existing suite.\n" });
    repo.commit("Relocate a service");
    assert.deepEqual(run(repo, {}, "body.md").errors, []);
  });

  it("reads a reason from the GitHub pull request payload through the Keel CLI", () => {
    const repo = createRepo();
    repo.write({ [FILE]: SOURCE, "event.json": JSON.stringify({ pull_request: { body: "Tests-Waiver: Existing test evidence is linked in the PR." } }) });
    repo.commit("Relocate a tested service");
    const outcome = spawnSync(process.execPath, [CLI, "check", "tests", "--base", repo.base], {
      cwd: repo.dir, encoding: "utf8", env: { ...process.env, GITHUB_EVENT_NAME: "pull_request", GITHUB_EVENT_PATH: path.join(repo.dir, "event.json") },
    });
    assert.equal(outcome.status, 0, outcome.stderr);
    assert.match(outcome.stdout, /Tests-Waiver used: Existing test evidence/);
  });
});

it("merges LCOV records by original source and counts each line once", () => {
  const root = path.dirname(CLI);
  const hits = readLineCoverage(coverageFor(FILE, [1, 0, 0]) + coverageFor(path.join(root, FILE), [0, 1, 0]), root);
  assert.deepEqual(hits.get(FILE), { covered: 2, total: 3 });
});
