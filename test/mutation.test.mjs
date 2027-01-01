import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { checkWorkflow, parseWorkflow } from "../checks/ci-policy.mjs";
import { DEFAULT_CONFIG } from "../checks/index.mjs";
import { planMutation, runMutation } from "../checks/mutation.mjs";
import { createRepo } from "./helpers.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const BIN = path.join(ROOT, "bin/keel.mjs");
const FILE = "apps/api/src/domain/discount.ts";
const MANIFEST = JSON.stringify({ name: "@demo/api", devDependencies: { vitest: "5.1.2" } });
const OLD = "export const old = (a: number) => a + 1;\n";

/** A product whose branch adds two lines to a calculation that already exists. */
function product(files = {}) {
  const repo = createRepo({ "package.json": "{}", "apps/api/package.json": MANIFEST, [FILE]: OLD });
  repo.write({ [FILE]: `${OLD}\nexport const total = (cents: number) =>\n  cents * 0.9;\n`, ...files });
  repo.commit("feat: discount");
  return { cwd: repo.dir, base: repo.base, config: DEFAULT_CONFIG };
}

/** A Stryker that writes the given mutants in its report. */
function stryker(mutants, outcome = { status: 0 }) {
  const calls = [];
  const run = ({ cwd, settings }) => {
    calls.push({ cwd, settings });
    if (mutants) fs.writeFileSync(settings.jsonReporter.fileName, JSON.stringify({ files: { "src/domain/discount.ts": { mutants } } }));
    return outcome;
  };
  return { run, calls };
}
const mutant = (status, line = 4) => ({ status, mutatorName: "ArithmeticOperator", replacement: "cents / 0.9", location: { start: { line, column: 3 }, end: { line, column: 14 } } });

describe("keel mutation", () => {
  it("looks only at the changed lines of calculations", () => {
    const context = product({
      "apps/api/src/routes/pay.ts": "export {};\n",
      "apps/api/src/domain/discount.test.ts": "export {};\n",
      "apps/api/src/features/cart/Cart.tsx": "export {};\n",
      "apps/api/src/features/cart/sum.ts": "export {};\n",
    });
    assert.deepEqual(planMutation(context), { workspaces: [{ dir: "apps/api", mutate: ["src/domain/discount.ts:2-4", "src/features/cart/sum.ts:1-1"] }], skipped: [] });
  });

  it("names the workspaces it cannot check", () => {
    const context = product({ "packages/core/package.json": "{}", "packages/core/src/domain/tax.ts": "export {};\n" });
    assert.match(planMutation(context).skipped.join("\n"), /packages\/core.*Vitest/);
  });

  it("warns about each change that no test noticed and never fails", () => {
    const context = product();
    const { run, calls } = stryker([mutant("Survived"), mutant("NoCoverage", 3), mutant("Killed"), mutant("Timeout"), mutant("CompileError")]);
    const { warnings, notes, status } = runMutation(context, run);
    assert.equal(status, 0);
    assert.equal(warnings.length, 2);
    assert.deepEqual([warnings[0].file, warnings[0].line], [FILE, 4]);
    assert.match(warnings[0].text, /cents \* 0\.9.*cents \/ 0\.9.*no test failed/);
    assert.match(warnings[1].text, /no test runs/);
    assert.match(notes.join("\n"), /2 of 4/);
    assert.match(runMutation(context, stryker([{ ...mutant("Survived"), replacement: "{}" }]).run).warnings[0].text, /whole block was removed and no test failed/);
    assert.equal(calls[0].cwd, path.join(context.cwd, "apps/api"));
    assert.equal(calls[0].settings.thresholds.break, null);
  });

  it("says when the run did not finish instead of reporting success", () => {
    for (const [outcome, message] of [[{ status: null, timedOut: true }, /10 minutes/], [{ status: 1, output: "Initial test run failed" }, /Initial test run failed/]]) {
      const result = runMutation(product(), stryker(null, outcome).run);
      assert.equal(result.status, 0);
      assert.match(result.warnings.map(({ text }) => text).join("\n"), message);
    }
  });

  it("removes its temporary files", () => {
    const context = product();
    const temp = path.join(context.cwd, "apps/api/.stryker-tmp");
    runMutation(context, ({ settings }) => { fs.mkdirSync(temp); return stryker([]).run({ settings }); });
    assert.equal(fs.existsSync(temp), false);
  });

  it("explains how to install the tool, and has nothing to do without calculations", () => {
    const { cwd, base } = product();
    const run = (from) => spawnSync(process.execPath, [BIN, "mutation", "--base", from], { cwd, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "" } });
    const missing = run(base);
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /keel add mutation-testing/);
    const nothing = run("HEAD");
    assert.equal(nothing.status, 0, nothing.stderr);
    assert.match(nothing.stdout, /No changed calculation/);
  });

  it("ships an optional workflow that follows the CI policy", () => {
    const file = path.join(ROOT, "blueprints/mutation-testing/files/.github/workflows/mutation.yml");
    const pins = JSON.parse(fs.readFileSync(path.join(ROOT, "templates/framework/action-pins.json"), "utf8"));
    assert.deepEqual(checkWorkflow(parseWorkflow(fs.readFileSync(file, "utf8")), { pins, allowedEvents: DEFAULT_CONFIG.ci.allowedEvents }, "mutation.yml"), []);
  });
});
