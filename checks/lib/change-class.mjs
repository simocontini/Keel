/**
 * Derives how much process a change needs from its diff (ADR-0022). The agent does not declare the
 * class, so it cannot call a large or sensitive change small.
 */
import { createRequire } from "node:module";
import { git, showFile, trackedFiles } from "./git.mjs";
import { matchesAny } from "./glob.mjs";

const load = createRequire(import.meta.url);
const SCRIPT = /\.[cm]?[jt]sx?$/u;
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
/** Comments that change what a tool or the compiler does. */
const DIRECTIVE = /eslint-|@ts-|(?:v8|c8|istanbul) ignore|keel-allow|@vitest-|@jsx|webpack|[#@]__PURE__|^\s*\/\/\/\s*</u;
/** Attributes whose value a person reads and the code does not. */
const TEXT_ATTRIBUTES = new Set(["title", "alt", "placeholder", "aria-label", "aria-description"]);
const SIZE_FACTOR = 3;

/** @typedef {{ kind: "comments" | "text" | "small" | "full", summary: string }} ChangeClass */
/** @typedef {{ cwd: string, base: string, config: typeof import("./config.mjs").DEFAULT_CONFIG }} Context */

/**
 * Reads the tokens of a source file without comments and spacing. Visible text is replaced, when asked.
 * @param {string} file path, which decides the syntax
 * @param {string} source file content
 * @param {boolean} hideText whether to replace the text people read
 * @returns {string} tokens joined by a character that source code does not contain
 */
function readTokens(file, source, hideText) {
  const ts = load("typescript");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const tokens = [];
  const isText = (node) => ts.isJsxText(node) || (ts.isStringLiteral(node) && ts.isJsxAttribute(node.parent) && TEXT_ATTRIBUTES.has(node.parent.name.getText(tree)));
  const visit = (node) => {
    if (ts.isJSDoc(node)) return;
    const children = node.getChildren(tree);
    if (children.length > 0) children.forEach(visit);
    else if (ts.isJsxText(node) && node.text.trim() === "") return;
    else tokens.push(hideText && isText(node) ? "text" : `${node.kind}:${node.getText(tree)}`);
  };
  visit(tree);
  return tokens.join("\u0001");
}

/**
 * Tells whether every file has the same tokens before and after.
 * @param {string[]} files changed source files
 * @param {{ cwd: string, start: string }} range repository and merge base
 * @param {boolean} hideText whether a different visible text still counts as equal
 * @returns {boolean}
 */
function haveSameTokens(files, { cwd, start }, hideText) {
  return files.every((file) => {
    const before = showFile(start, file, cwd);
    const after = showFile("HEAD", file, cwd);
    return SCRIPT.test(file) && before !== null && after !== null && readTokens(file, before, hideText) === readTokens(file, after, hideText);
  });
}

/**
 * Reads the added and removed lines of the changed files.
 * @param {string[]} files changed files
 * @param {{ cwd: string, start: string }} range repository and merge base
 * @returns {string[]}
 */
function changedLines(files, { cwd, start }) {
  if (files.length === 0) return [];
  const diff = git(["diff", "-U0", "--no-color", "--no-renames", "--no-ext-diff", start, "HEAD", "--", ...files], cwd, false);
  return diff.split("\n").filter((line) => /^[+-](?![+-]{2} )/u.test(line)).map((line) => line.slice(1));
}

/**
 * Names the area of a file: its feature, or its folder.
 * @param {string} file repository-relative path
 * @returns {string}
 */
function areaOf(file) {
  return /^.*?\/?features\/[^/]+(?=\/)/u.exec(file)?.[0] ?? file.split("/").slice(0, -1).join("/");
}

/**
 * Finds a sign that the change touches permissions, money, data or a public interface.
 * @param {string[]} files every changed file
 * @param {string[]} lines changed lines of the source files
 * @param {typeof import("./config.mjs").DEFAULT_CONFIG.shortPath} limits settings
 * @returns {string | null}
 */
function findSensitive(files, lines, { sensitiveGlobs, sensitiveWords }) {
  const file = files.find((item) => matchesAny(item, sensitiveGlobs));
  if (file) return `it touches ${file}`;
  // Word parts, so that "isAuthorized" and "user_role" count and "controller" does not.
  const words = [...files, ...lines].flatMap((text) => text.replace(/([a-z\d])([A-Z])/gu, "$1 $2").match(/[A-Za-z]+/gu) ?? []);
  const word = words.find((item) => sensitiveWords.some((start) => item.toLowerCase().startsWith(start)));
  if (!word) return null;
  const source = [...files, ...lines].flatMap((text) => text.match(/[\w$]+/gu) ?? []).find((item) => item.includes(word));
  return `it mentions "${source ?? word}"`;
}

/**
 * Measures a feature that has no specification.
 * @param {Context} context repository and settings
 * @param {string} area area of the change
 * @returns {number} lines of its source files, zero when it has a spec or is not a feature
 */
function linesWithoutSpec({ cwd, config }, area) {
  const name = /(?:^|\/)features\/([^/]+)$/u.exec(area)?.[1];
  if (!name || showFile("HEAD", `${config.specs.dir}/${name}.md`, cwd) !== null) return 0;
  const files = trackedFiles(cwd, [area]).filter((file) => SCRIPT.test(file) && !TEST_FILE.test(file));
  return files.reduce((sum, file) => sum + (showFile("HEAD", file, cwd) ?? "").split("\n").length, 0);
}

/**
 * Lists why a change is not small.
 * @param {Context} context repository and settings
 * @param {{ files: string[], source: string[], lines: string[] }} change every file, source files and their changed lines
 * @returns {string | null} first reason, null for a small change
 */
function whyNotSmall(context, { files, source, lines }) {
  const { shortPath } = context.config;
  const areas = new Set(source.map(areaOf));
  const sensitive = findSensitive(files, lines, shortPath);
  if (sensitive) return sensitive;
  if (source.length > shortPath.maxFiles) return `${source.length} source files changed, more than ${shortPath.maxFiles}`;
  if (lines.length > shortPath.maxLines) return `${lines.length} lines changed, more than ${shortPath.maxLines}`;
  if (areas.size > 1) return `it touches ${areas.size} areas: ${[...areas].join(", ")}`;
  if (source.some((file) => showFile("HEAD", file, context.cwd) === null)) return "it removes a file";
  if (linesWithoutSpec(context, [...areas][0] ?? "") > shortPath.maxLines * SIZE_FACTOR) return `${[...areas][0]} has grown without a spec`;
  if (!files.some((file) => TEST_FILE.test(file) && showFile("HEAD", file, context.cwd) !== null)) return "no test changed with it";
  return null;
}

/**
 * Derives the class of the change between the merge base and HEAD.
 * @param {Context} context repository, base and settings of the target branch
 * @returns {ChangeClass}
 */
export function classifyChange(context) {
  const { cwd, base, config } = context;
  if (!config.shortPath.enabled) return { kind: "full", summary: "the project does not use the short path" };
  const range = { cwd, start: git(["merge-base", base, "HEAD"], cwd) };
  const files = git(["diff", "--name-only", "--no-renames", "-z", range.start, "HEAD"], cwd, false).split("\0").filter(Boolean);
  const source = files.filter((file) => !matchesAny(file, config.docs.docGlobs) && !TEST_FILE.test(file));
  const lines = changedLines(source, range);
  if (source.length === 0) return { kind: "full", summary: "no source file changed" };
  if (!lines.some((line) => DIRECTIVE.test(line))) {
    if (haveSameTokens(source, range, false)) return { kind: "comments", summary: "only comments or formatting changed" };
    if (haveSameTokens(source, range, true)) return { kind: "text", summary: "only text that people read changed" };
  }
  const reason = whyNotSmall(context, { files, source, lines });
  if (reason) return { kind: "full", summary: reason };
  const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
  return { kind: "small", summary: `small change (${plural(source.length, "file")}, ${plural(lines.length, "line")})` };
}
