import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { checkEvidence, checkSpecs, DEFAULT_CONFIG } from "../checks/index.mjs";
import { createRepo } from "./helpers.mjs";

const CLI = path.resolve(import.meta.dirname, "../bin/keel-check.mjs");
const SPEC = "docs/features/discount.md";
const CODE = "apps/web/src/features/discount/total.ts";
const TEST = "apps/web/src/features/discount/total.test.ts";
const E2E = "apps/web/e2e/discount.spec.ts";
const REPORT = "coverage/test-results/web.json";
const PLAN = `# Discount
## Acceptance criteria
1. A 10% coupon lowers a 1000 cent total to 900.

## Plan
Scope: Apply the coupon to the total.
Risks: Rounding.
Rollback: Remove the coupon.
- [x] T1 | 1 | - | ${CODE}, ${TEST} | Apply the coupon.

## Proof
- P1 | 1 | ${TEST} | applies the coupon | pnpm test | The total is 900.

## Revisions
- R1 | Initial discount.
`;
const SOURCES = {
  [CODE]: "export const total = (cents: number) => cents * 0.9;\n",
  [TEST]: 'import { total } from "./total";\n\ndescribe("discount", () => {\n  it("applies the coupon", async () => {\n    const result = total(1000);\n    expect(result).toBe(900);\n    await expect(Promise.resolve(result)).resolves.toBe(900);\n  });\n});\n',
};
const config = { ...DEFAULT_CONFIG, tests: { ...DEFAULT_CONFIG.tests, requireResults: true } };

/** A Vitest or Jest JSON report with one file. */
const vitest = (dir, results, file = TEST) => JSON.stringify({ startTime: Date.now() + 5000, testResults: [{ name: path.join(dir, file), assertionResults: results.map(([title, status]) => ({ title, status, ancestorTitles: ["discount"] })) }] });
/** A Playwright JSON report with one spec. */
const playwright = (dir, title, status) => JSON.stringify({
  config: { rootDir: path.join(dir, "apps/web/e2e") }, stats: { startTime: new Date(Date.now() + 5000).toISOString() },
  suites: [{ title: "discount.spec.ts", specs: [], suites: [{ title: "discount", specs: [{ title, file: "discount.spec.ts", ok: true, tests: [{ status: "expected", results: [{ status: "failed" }, { status }] }] }] }] }],
});

/** Commits the feature and returns a function that runs the check with the given reports. */
function feature(plan = PLAN, files = SOURCES) {
  const repo = createRepo();
  repo.write({ [SPEC]: plan, ...files });
  repo.commit("feat: discount");
  return { ...repo, run: (settings = config) => checkEvidence({ cwd: repo.dir, base: repo.base, config: settings }) };
}

describe("evidence from test results", () => {
  it("accepts a proof whose test passed and shows what the reviewer compares", () => {
    const repo = feature();
    repo.write({ [REPORT]: vitest(repo.dir, [["applies the coupon", "passed"]]) });
    const result = repo.run();
    assert.deepEqual(result.errors, []);
    const notes = result.notes.join("\n");
    for (const text of ["discount.md P1", "criterion 1: A 10% coupon lowers a 1000 cent total to 900.", "expected: The total is 900.", "expect(result).toBe(900)", "resolves.toBe(900)", `${TEST}:4`, "passed"]) assert.ok(notes.includes(text), text);
  });

  for (const [status, message] of [["failed", /P1.*failed/], ["skipped", /P1.*skipped/], ["pending", /P1.*pending/], ["todo", /P1.*todo/]]) {
    it(`rejects a proof whose test is ${status}`, () => {
      const repo = feature();
      repo.write({ [REPORT]: vitest(repo.dir, [["applies the coupon", status]]) });
      assert.match(repo.run().errors.join("\n"), message);
    });
  }

  it("rejects a test that did not run, and one of two with the same title that failed", () => {
    const repo = feature();
    repo.write({ [REPORT]: vitest(repo.dir, [["something else", "passed"]]) });
    assert.match(repo.run().errors.join("\n"), /P1.*did not run/);
    repo.write({ [REPORT]: vitest(repo.dir, [["applies the coupon", "passed"], ["applies the coupon", "failed"]]) });
    assert.match(repo.run().errors.join("\n"), /P1.*failed/);
  });

  it("reads Playwright reports, where the last attempt counts", () => {
    const plan = PLAN.replaceAll(`${TEST} |`, `${E2E} |`).replace(`, ${E2E} |`, `, ${E2E} |`);
    const repo = feature(plan, { [CODE]: SOURCES[CODE], [E2E]: 'test("applies the coupon", async () => { expect(1).toBe(1); });\n' });
    repo.write({ [REPORT]: playwright(repo.dir, "applies the coupon", "passed") });
    assert.deepEqual(repo.run().errors, []);
    repo.write({ [REPORT]: playwright(repo.dir, "applies the coupon", "skipped") });
    assert.match(repo.run().errors.join("\n"), /skipped/);
  });

  it("asks for a report when the project requires it and only recommends one otherwise", () => {
    const repo = feature();
    assert.match(repo.run().errors.join("\n"), /coverage\/test-results/);
    const optional = repo.run(DEFAULT_CONFIG);
    assert.deepEqual(optional.errors, []);
    assert.match(optional.warnings.join("\n"), /coverage\/test-results/);
    repo.write({ [REPORT]: vitest(repo.dir, [["applies the coupon", "failed"]]) });
    assert.match(repo.run(DEFAULT_CONFIG).errors.join("\n"), /failed/);
  });

  it("rejects an unreadable report and warns about one older than the commit", () => {
    const repo = feature();
    repo.write({ [REPORT]: "{" });
    assert.match(repo.run().errors.join("\n"), /web\.json/);
    repo.write({ [REPORT]: '{"results":[]}' });
    assert.match(repo.run().errors.join("\n"), /Vitest, Jest or Playwright/);
    repo.write({ [REPORT]: vitest(repo.dir, [["applies the coupon", "passed"]]).replace(/"startTime":\d+/u, '"startTime":1000') });
    assert.match(repo.run().warnings.join("\n"), /before the checked commit/);
  });

  it("has nothing to prove without a plan in the branch", () => {
    const repo = createRepo();
    repo.write({ "README.md": "# Changed\n" });
    repo.commit("docs: readme");
    const result = checkEvidence({ cwd: repo.dir, base: repo.base, config });
    assert.deepEqual([result.errors, result.warnings], [[], []]);
  });

  it("writes the comparison in the summary of the CI run without letting the spec format it", () => {
    const repo = feature(PLAN.replace("lowers a 1000", "<img src=x> `lowers` a 1000"));
    repo.write({ [REPORT]: vitest(repo.dir, [["applies the coupon", "passed"]]) });
    const summary = path.join(repo.dir, ".git/summary.md");
    const { status, stdout } = spawnSync(process.execPath, [CLI, "evidence", "--base", "HEAD~1"], { cwd: repo.dir, encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: summary, GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "ada/demo", GITHUB_RUN_ID: "7", GITHUB_SHA: "abc" } });
    assert.equal(status, 0, stdout);
    const text = fs.readFileSync(summary, "utf8");
    assert.match(text, /\| Criterion \| Expected \| Assertions in the test \| Result \|/);
    assert.match(text, /900/);
    assert.match(text, /actions\/runs\/7/);
    assert.doesNotMatch(text, /<img/);
  });
});

describe("the Evidence section with required results", () => {
  const errors = (plan, settings = config) => {
    const repo = feature(plan);
    return checkSpecs({ cwd: repo.dir, base: repo.base, config: settings }).errors.join("\n");
  };

  it("is no longer needed, and keeps only what a person observed", () => {
    assert.equal(errors(PLAN), "");
    assert.match(errors(PLAN, DEFAULT_CONFIG), /P1 needs observed evidence/);
    assert.equal(errors(`${PLAN}\n## Evidence\n- P1 | R1 | observed | The cart showed 9,00 in Chromium.\n`), "");
    assert.match(errors(`${PLAN}\n## Evidence\n- P1 | R1 | pass | Returned 900.\n`), /P1.*observed/);
    assert.match(errors(`${PLAN}\n## Evidence\n- P1 | R2 | observed | The cart showed 9,00.\n`), /P1.*R1/);
  });
});
