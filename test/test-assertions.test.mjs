import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { ESLint } from "eslint";
import { createConfig } from "../eslint/index.mjs";

const ROOT = path.resolve(import.meta.dirname, "fixtures-virtual");
const RULE = "keel/test-assertions";
const eslint = new ESLint({ cwd: ROOT, overrideConfigFile: true, overrideConfig: createConfig() });

/** Returns the messages of the rule for a snippet placed at the given path. */
async function findings(code, file = "apps/web/src/features/orders/domain/discount.test.ts") {
  const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, file) });
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  return result.messages.filter((message) => message.ruleId === RULE).map((message) => message.message);
}

const missing = {
  "an empty body": `it("a", () => {});`,
  "a call without an assertion": `it("a", () => { run(); });`,
  "a table test": `it.each([1, 2])("a %s", (n) => { run(n); });`,
  "a tagged table test": "it.each`n\n${1}`(\"a $n\", ({ n }) => { run(n); });",
  "a Node test": `import { it } from "node:test";\nit("a", () => { run(); });`,
  "a Playwright test": `import { test } from "@playwright/test";\ntest("a", async ({ page }) => { await page.goto("/"); });`,
  "a test with options": `it("a", { timeout: 5 }, () => { run(); });`,
  "a test with a trailing timeout": `it("a", () => { run(); }, 5000);`,
  "a named callback": `function body() { run(); }\nit("a", body);`,
  "a local helper that checks nothing": `const helper = () => run();\nit("a", () => { helper(); });`,
  "an assertion count alone": `it("a", () => { expect.assertions(1); run(); });`,
  "a word that only starts like an assertion": `it("a", () => { expected(); assertive(); });`,
  "a recursive helper": `function loop() { loop(); }\nit("a", () => { loop(); });`,
};
const constant = {
  "expect(true)": `it("a", () => { run(); expect(true).toBe(true); });`,
  "equal literals": `it("a", () => { expect(1).toEqual(1); });`,
  "a constant variable": `const five = 5;\nit("a", () => { expect(five).toBe(5); });`,
  "literal collections": `it("a", () => { expect([1, { a: "b" }]).toEqual([1, { a: "b" }]); });`,
  "a negated matcher": `it("a", () => { expect(!false).not.toBe(false); });`,
  "assert.ok(true)": `it("a", () => { assert.ok(true); });`,
  "assert(1)": `it("a", () => { assert(1, "always"); });`,
  "assert.equal of literals": `it("a", () => { assert.equal(1, 1); });`,
};
const incomplete = {
  "expect without a matcher": `it("a", () => { expect(run()); });`,
  "a matcher that is not called": `it("a", () => { expect(run()).toBeTruthy; });`,
  "an awaited expect without a matcher": `it("a", async () => { await expect(run()); });`,
};
const accepted = {
  "a matcher on a result": `it("a", () => { expect(run()).toBe(3); });`,
  "a constant compared with a result": `it("a", () => { expect(3).toBe(run()); });`,
  "a mutable collection": `const calls = [];\nit("a", () => { run(calls); expect(calls).toEqual([1]); });`,
  "an inferred type": `it("a", () => { expectTypeOf(run()).toBeString(); });`,
  "a rejected promise": `it("a", async () => { await expect(run()).rejects.toThrow(); });`,
  "a returned promise": `it("a", () => expect(run()).resolves.toBe(1));`,
  "an imported helper named after its assertion": `import { expectRow } from "./helpers.js";\nit("a", () => { expectRow(run()); });`,
  "a local helper with another name": `function checkRow(row) { expect(row).toBe(1); }\nit("a", () => { checkRow(run()); });`,
  "a named callback": `const body = () => { expect(run()).toBe(1); };\nit("a", body);`,
  "node:assert": `it("a", () => { assert.equal(run(), 1); });`,
  "the Node test context": `it("a", (t) => { t.assert.equal(run(), 1); });`,
  "assert.fail in a catch pattern": `it("a", () => { try { run(); assert.fail("no error"); } catch (error) { handle(error); } });`,
  "a thrown error": `it("a", () => { if (run() !== 1) throw new Error("wrong"); });`,
  "a loop": `it("a", () => { for (const row of run()) { expect(row).toBe(1); } });`,
  "a table test": `it.each([1])("a %s", (n) => { expect(run(n)).toBe(n); });`,
  "supertest": `it("a", async () => { await request(app).get("/").expect(200); });`,
  "Chai properties": `it("a", () => { expect(run()).to.be.true; });`,
  "should": `it("a", () => { run().should.equal(1); });`,
  "a Testing Library query that throws": `it("a", async () => { await screen.findByRole("button"); });`,
  "a skipped or planned test": `it.skip("a", () => {});\nit.todo("b");`,
  "hooks, groups and steps": `test.describe("g", () => {});\ntest.beforeEach(() => { run(); });\ntest.extend({});\ntest.use({});`,
  "an unknown callback": `import { body } from "./body.js";\nit("a", body);`,
  "a regular expression": `const pattern = /a/;\npattern.test("a", () => {});`,
};

describe("keel/test-assertions", () => {
  for (const [name, code] of Object.entries(missing)) {
    it(`reports ${name}`, async () => assert.match((await findings(code)).join("\n"), /^This test checks nothing\./u));
  }
  for (const [name, code] of Object.entries(constant)) {
    it(`reports the constant assertion ${name}`, async () => {
      const messages = await findings(code);
      assert.equal(messages.length, 1);
      assert.match(messages[0], /compares only constants/u);
    });
  }
  for (const [name, code] of Object.entries(incomplete)) {
    it(`reports ${name}`, async () => {
      const messages = await findings(code);
      assert.equal(messages.length, 1);
      assert.match(messages[0], /never checks a result/u);
    });
  }
  for (const [name, code] of Object.entries(accepted)) {
    it(`accepts ${name}`, async () => assert.deepEqual(await findings(code), []));
  }

  it("applies to tests only", async () => {
    assert.deepEqual(await findings(`it("a", () => {});`, "apps/web/src/features/orders/domain/discount.ts"), []);
    assert.equal((await findings(`test("a", () => {});`, "e2e/login.ts")).length, 1);
  });

  it("still needs a person when the test expects the wrong value", async () => {
    assert.deepEqual(await findings(`it("applies a ten percent discount", () => { expect(discount(1000, 10)).toBe(1100); });`), []);
  });
});
