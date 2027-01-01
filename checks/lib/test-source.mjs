/** Reads the tests of a committed file without importing or running it. */
import { createRequire } from "node:module";
import { showFile } from "./git.mjs";

const load = createRequire(import.meta.url);
const TEST_FILE = /\.(?:test|spec)\.(?:[cm]?[jt]s|[jt]sx)$/u;

/** @typedef {{ line: number, assertions: string[] }} TestSource */

/**
 * Tells whether a path stays inside the repository and has no wildcard.
 * @param {string} file repository-relative path
 * @returns {boolean}
 */
export function isRepoPath(file) {
  return !/[\\:*?\x00]/u.test(file) && !file.split("/").some((part) => ["", ".", ".."].includes(part));
}

/**
 * Tells whether the options of a test switch it off.
 * @param {typeof import("typescript")} ts compiler
 * @param {import("typescript").CallExpression} node test call
 * @returns {boolean}
 */
function isSkipped(ts, node) {
  const options = node.arguments[1];
  if (!options || !ts.isObjectLiteralExpression(options)) return false;
  return options.properties.some((prop) =>
    ["skip", "todo", "only"].includes(prop.name?.text) && prop.initializer?.kind !== ts.SyntaxKind.FalseKeyword);
}

/**
 * Collects the assertion statements inside a test.
 * @param {typeof import("typescript")} ts compiler
 * @param {import("typescript").Node} test test call
 * @param {import("typescript").SourceFile} tree parsed file
 * @returns {string[]} source text on one line each
 */
function readAssertions(ts, test, tree) {
  const found = [];
  const visit = (node) => {
    const text = ts.isCallExpression(node) ? node.getText(tree).replace(/\s+/gu, " ") : "";
    if (/^(?:expect|assert)/u.test(text)) found.push(text);
    else ts.forEachChild(node, visit);
  };
  test.arguments.slice(1).forEach(visit);
  return found;
}

/**
 * Lists the active tests of a committed file by their literal title. The TypeScript peer parses the
 * source: nothing is imported, executed or read through a working-tree symlink.
 * @param {string} file repository-relative path
 * @param {string} cwd repository root
 * @returns {Map<string, TestSource>}
 */
export function readTests(file, cwd) {
  const tests = new Map();
  if (!isRepoPath(file) || !TEST_FILE.test(file)) return tests;
  const source = showFile("HEAD", file, cwd);
  if (!source) return tests;
  const ts = load("typescript");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const call = node.expression.getText(tree);
      if (/\.(?:skip|todo|only|fixme)$/u.test(call) || isSkipped(ts, node)) return;
      const title = node.arguments[0];
      if (/^(?:it|test)$/u.test(call) && title && ts.isStringLiteralLike(title) && node.arguments.length > 1) {
        tests.set(title.text, { line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1, assertions: readAssertions(ts, node, tree) });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return tests;
}
