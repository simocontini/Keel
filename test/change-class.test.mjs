import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkDocs, checkSpecs, checkTests, DEFAULT_CONFIG } from "../checks/index.mjs";
import { classifyChange } from "../checks/lib/change-class.mjs";
import { createRepo } from "./helpers.mjs";

const CODE = "apps/web/src/features/cart/domain/total.ts";
const TEST = "apps/web/src/features/cart/domain/total.test.ts";
const PAGE = "apps/web/src/features/cart/CartPage.tsx";
const SPEC = "docs/features/cart.md";
const OLD = `// Adds up the cart.\nexport function total(cents: number, quantity: number): number {\n  return cents * quantity;\n}\n`;
const PAGE_OLD = `export function CartPage({ open }: { open: boolean }) {\n  return <section title="Cart"><h1>Your cart</h1>{open ? <a href="/pay" aria-label="Pay now">Pay</a> : null}</section>;\n}\n`;
const TEST_OLD = `import { total } from "./total";\nit("adds up", () => { expect(total(100, 2)).toBe(200); });\n`;
const NEW_TEST = `${TEST_OLD}it("limits the quantity", () => { expect(total(100, 11)).toBe(1000); });\n`;
const FIX = OLD.replace("cents * quantity", "cents * Math.min(quantity, 10)");
const base = { ".framework/project.json": "{}", [CODE]: OLD, [TEST]: TEST_OLD, [PAGE]: PAGE_OLD };

/** Commits changes on top of a bootstrapped product. */
function change(files, initial = base) {
  const repo = createRepo(initial);
  repo.write(files);
  repo.commit("fix: change");
  return { cwd: repo.dir, base: repo.base, config: DEFAULT_CONFIG };
}
const kind = (files, initial) => classifyChange(change(files, initial)).kind;

describe("class of a change, derived from the diff", () => {
  it("recognizes comments and formatting", () => {
    assert.equal(kind({ [CODE]: OLD.replace("Adds up the cart.", "Adds up the cart, without shipping.").replace("  return", "    return") }), "comments");
    assert.equal(kind({ [CODE]: `/** Doc. */\n${OLD}` }), "comments");
  });

  for (const [name, from, to] of [["an operator", "*", "+"], ["a keyword", "export function", "export async function"], ["a name", "cents * quantity", "quantity * quantity"]]) {
    it(`does not take ${name} for a comment`, () => assert.notEqual(kind({ [CODE]: OLD.replace(from, to) }), "comments"));
  }

  it("does not take a comment that directs a tool for a comment", () => {
    for (const text of ["// eslint-disable-next-line max-depth", "// @ts-expect-error old types", "/* v8 ignore next */"]) {
      assert.notEqual(kind({ [CODE]: `${text}\n${OLD}` }), "comments", text);
      assert.notEqual(kind({ [CODE]: OLD }, { ...base, [CODE]: `${text}\n${OLD}` }), "comments", `removed ${text}`);
    }
  });

  it("recognizes visible text, not values the code uses", () => {
    assert.equal(kind({ [PAGE]: PAGE_OLD.replace("Your cart", "Your basket").replace('title="Cart"', 'title="Basket"').replace("Pay now", "Pay the basket") }), "text");
    assert.equal(kind({ [PAGE]: PAGE_OLD.replace('"/pay"', '"/other"') }), "full");
  });

  it("recognizes a small change with its test", () => {
    const result = classifyChange(change({ [CODE]: FIX, [TEST]: NEW_TEST, "CHANGELOG.md": "- Limit.\n" }));
    assert.equal(result.kind, "small");
    assert.match(result.summary, /1 file, 2 lines/);
  });

  it("recognizes a small new calculation", () => {
    assert.equal(kind({ "apps/web/src/features/orders/domain/discount.ts": "export const half = (cents: number) => cents / 2;\n", "apps/web/src/features/orders/domain/discount.test.ts": "it('halves', () => {});\n" }), "small");
  });

  const big = Array.from({ length: 90 }, (_, index) => `export const value${index} = ${index};`).join("\n");
  for (const [name, files, reason, initial = base] of [
    ["no changed test", { [CODE]: FIX }, /test/],
    ["too many lines", { [CODE]: `${OLD}${big}\n`, [TEST]: NEW_TEST }, /lines/],
    ["too many files", { [CODE]: FIX, [TEST]: NEW_TEST, ...Object.fromEntries(["a", "b", "c"].map((file) => [`apps/web/src/features/cart/domain/${file}.ts`, "export {};\n"])) }, /files/],
    ["two areas", { [CODE]: FIX, [TEST]: NEW_TEST, "apps/web/src/features/orders/list.ts": "export {};\n" }, /areas/],
    ["a dependency", { [CODE]: FIX, [TEST]: NEW_TEST, "apps/web/package.json": "{}" }, /package\.json/],
    ["a migration", { [CODE]: FIX, [TEST]: NEW_TEST, "packages/db/migrations/1.sql": "select 1;" }, /migrations/],
    ["a route", { "apps/api/src/routes/cart.ts": "export {};\n", "apps/api/src/routes/cart.test.ts": "it('x', () => {});\n" }, /routes/],
    ["the contract", { [CODE]: FIX, [TEST]: NEW_TEST, "packages/api-spec/openapi.yaml": "openapi: 3.1.0" }, /api-spec/],
    ["a permission", { [CODE]: FIX.replace("return", "if (user.role === 'viewer') return 0;\n  return"), [TEST]: NEW_TEST }, /role/],
    ["a payment area", { "apps/web/src/features/refunds/refund.ts": "export const a = 1;\n", "apps/web/src/features/refunds/refund.test.ts": "it('x', () => {});\n" }, /refund/],
    ["a removed permission check", { [CODE]: OLD, [TEST]: NEW_TEST }, /isAuthorized/, { ...base, [CODE]: OLD.replace("  return", "  if (!isAuthorized()) return 0;\n  return") }],
  ]) {
    it(`keeps the full path for ${name}`, () => {
      const result = classifyChange(change(files, initial));
      assert.equal(result.kind, "full");
      assert.match(result.summary, reason);
    });
  }

  it("keeps the full path when a feature without a spec has grown", () => {
    const grown = { ...base, "apps/web/src/features/cart/domain/rules.ts": `${big}\n${big.replaceAll("value", "other")}\n${big.replaceAll("value", "more")}\n` };
    assert.match(classifyChange(change({ [CODE]: FIX, [TEST]: NEW_TEST }, grown)).summary, /without a spec/);
    assert.equal(kind({ [CODE]: FIX, [TEST]: NEW_TEST }, { ...grown, [SPEC]: "# Cart\n## Acceptance criteria\n1. Adds up.\n" }), "small");
  });

  it("keeps the full path when the project turns the short path off", () => {
    const repo = createRepo(base);
    repo.write({ [TEST]: NEW_TEST });
    repo.commit("test: more");
    const context = { cwd: repo.dir, base: repo.base, config: { ...DEFAULT_CONFIG, shortPath: { ...DEFAULT_CONFIG.shortPath, enabled: false } } };
    assert.equal(classifyChange(context).kind, "full");
  });
});

describe("what each class needs", () => {
  const errors = (check, files, initial) => check(change(files, initial)).errors;

  it("asks nothing more for a comment", () => {
    const files = { [CODE]: OLD.replace("Adds up the cart.", "Adds up the cart, without shipping.") };
    for (const check of [checkSpecs, checkDocs, checkTests]) assert.deepEqual(errors(check, files), []);
  });

  it("asks only a line of documentation for a text", () => {
    const files = { [PAGE]: PAGE_OLD.replace("Your cart", "Your basket") };
    for (const check of [checkSpecs, checkTests]) assert.deepEqual(errors(check, files), []);
    assert.equal(errors(checkDocs, files).length, 1);
  });

  it("asks test, coverage and documentation, but no plan, for a small change", () => {
    const files = { [CODE]: FIX, [TEST]: NEW_TEST };
    const specs = checkSpecs(change(files));
    assert.deepEqual(specs.errors, []);
    assert.match(specs.notes.join("\n"), /Short path: small change/);
    assert.equal(errors(checkDocs, files).length, 1);
    assert.match(errors(checkTests, files).join("\n"), /lcov/i);
  });

  it("explains why a change needs the full path", () => {
    const result = checkSpecs(change({ [CODE]: FIX }));
    assert.ok(result.errors.length > 0);
    assert.match(result.notes.join("\n"), /Full path:.*test/);
  });

  it("does not let a small change alter an agreed plan", () => {
    const plan = "# Cart\n## Acceptance criteria\n1. Adds up.\n\n## Plan\nScope: Add up.\nRisks: None known.\nRollback: Revert.\n- [x] T1 | 1 | - | a.ts | Add up.\n\n## Proof\n- P1 | 1 | a.test.ts | adds | pnpm test | 2.\n\n## Revisions\n- R1 | Start.\n";
    const edited = checkSpecs(change({ [CODE]: FIX, [TEST]: NEW_TEST, [SPEC]: plan.replace("Adds up.", "Adds up to ten.") }, { ...base, [SPEC]: plan }));
    assert.match(edited.errors.join("\n"), /revision/);
    const stripped = checkSpecs(change({ [CODE]: FIX, [TEST]: NEW_TEST, [SPEC]: plan.split("## Plan")[0] }, { ...base, [SPEC]: plan }));
    assert.match(stripped.errors.join("\n"), /Plan/);
    assert.deepEqual(checkSpecs(change({ [CODE]: FIX, [TEST]: NEW_TEST }, { ...base, [SPEC]: plan })).errors, []);
  });
});
