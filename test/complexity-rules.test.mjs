import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { Linter } from "eslint";
import tseslint from "typescript-eslint";
import { plugin } from "../eslint/index.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const linter = new Linter();

/** Runs one Keel rule on a TSX snippet and returns its messages. */
function lint(code, rule, options = []) {
  const messages = linter.verify(code, [{
    files: ["**/*.tsx"],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { keel: plugin },
    rules: { [rule]: ["error", ...options] },
  }], "a.tsx");
  assert.deepEqual(messages.filter((message) => message.fatal), []);
  return messages;
}

/** Returns the complexity of each function reported with a limit of zero. */
function scores(code) {
  return lint(code, "keel/cognitive-complexity", [0]).map((message) => Number(/complexity (\d+)/u.exec(message.message)[1]));
}

/** Expected scores worked out by hand from the definition in standards/core/03-complexity.md. */
const cases = [
  ["a straight function", "function f() { a(); return b; }", []],
  ["one condition", "function f() { if (a) b(); }", [1]],
  ["else if and else, which add one each without nesting", "function f() { if (a) b(); else if (c) d(); else e(); }", [3]],
  ["nested conditions, 1 + 2 + 3", "function f() { if (a) { if (b) { if (c) d(); } } }", [6]],
  ["a condition nested in else, 1 + 1 + 2", "function f() { if (a) b(); else { c(); if (d) e(); } }", [4]],
  ["every loop", "function f() { for (;;) a(); for (const x of b) c(); for (const y in d) e(); while (g) h(); do i(); while (j); }", [5]],
  ["a condition in a loop, 1 + 2", "function f() { for (const a of b) { if (c) d(); } }", [3]],
  ["a switch once, whatever its cases", "function f() { switch (a) { case 1: b(); break; case 2: c(); break; default: d(); } }", [1]],
  ["a catch, but not try and finally", "function f() { try { a(); } catch { b(); } finally { c(); } }", [1]],
  ["a nested ternary, 1 + 2", "const f = () => (a ? (b ? 1 : 2) : 3);", [3]],
  ["one run of the same operator", "function f() { return a && b && c && d; }", [1]],
  ["each change of operator", "function f() { return a && b || c && d; }", [3]],
  ["operators inside a condition, 1 + 1", "function f() { if (a && b) c(); }", [2]],
  ["a separate group, 1 + 1", "function f() { return a && !(b && c); }", [2]],
  ["no cost for defaults with ??", "function f() { return a ?? b?.c; }", []],
  ["no cost for conditional markup", "function F() { return <p>{a && <b/>}{c && <></>}</p>; }", []],
  ["labelled jumps, 1 + 2 + 1", "function f() { x: for (;;) { for (;;) { break x; } } }", [4]],
  ["a callback in a function with its own flow, 1 + 2", "function f() { if (a) b(); c(() => { if (d) e(); }); }", [3]],
  ["the callbacks of a function without its own flow, one by one", "function f() { c(() => { if (d) e(); }); g(() => { if (h) i(); else j(); }); }", [1, 2]],
  ["each method of a class", "class A { b() { if (c) d(); } e() { while (f) g(); } }", [1, 1]],
  ["nothing at module level", "if (a) b();", []],
];

describe("keel/cognitive-complexity (CPX-1)", () => {
  for (const [name, code, expected] of cases) {
    it(`counts ${name}`, () => assert.deepEqual(scores(code), expected));
  }

  it("accepts the limit, rejects one more and points at the function name", () => {
    const code = "\nexport function classify() { if (a) { if (b) c(); } }";
    assert.deepEqual(lint(code, "keel/cognitive-complexity", [3]), []);
    const [message] = lint(code, "keel/cognitive-complexity", [2]);
    assert.equal(message.message, "This function has cognitive complexity 3 and the limit is 2. Use early returns, named conditions or smaller functions (CPX-1).");
    assert.deepEqual([message.line, message.column], [2, 17]);
  });
});

describe("keel/no-identical-functions (CPX-8)", () => {
  const rule = "keel/no-identical-functions";
  const body = "{\n  const a = b();\n  const c = a + 1;\n  return c;\n}";

  it("reports a repeated body and names the first copy", () => {
    const messages = lint(`function first() ${body}\nconst second = () => ${body};`, rule);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].line, 6);
    assert.match(messages[0].message, /same body as the one on line 1/u);
  });

  it("ignores spacing and comments", () => {
    const spaced = body.replace("const a = b();", "const a   =   b(); // why");
    assert.equal(lint(`function first() ${body}\nfunction second() ${spaced}`, rule).length, 1);
  });

  it("accepts bodies that differ and bodies shorter than three lines", () => {
    assert.deepEqual(lint(`function first() ${body}\nfunction second() ${body.replace("1", "2")}`, rule), []);
    const short = "{\n  const a = b();\n  return a;\n}";
    assert.deepEqual(lint(`function first() ${short}\nfunction second() ${short}`, rule), []);
  });

  it("reports a repeated function once, without the functions inside it", () => {
    const outer = "{\n  const run = () => {\n    a();\n    b();\n    c();\n  };\n  return run;\n}";
    assert.equal(lint(`function first() ${outer}\nfunction second() ${outer}`, rule).length, 1);
  });
});

describe("dependencies", () => {
  it("do not include eslint-plugin-sonarjs", () => {
    for (const file of ["package.json", "pnpm-lock.yaml", ".framework/approved-dependencies.json", "eslint/index.mjs"]) {
      assert.doesNotMatch(fs.readFileSync(path.join(ROOT, file), "utf8"), /sonarjs/u, file);
    }
  });
});
