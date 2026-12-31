/**
 * Checks what can switch the preset off from inside the code: directive comments, independently of
 * ESLint's unused-disable report, and configuration files below the root (ADR-0015).
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { DEFAULT_CONFIG } from "./lib/config.mjs";
import { trackedFiles } from "./lib/git.mjs";
import { matchesAny } from "./lib/glob.mjs";
import { createResult } from "./result.mjs";

const DISABLE = /^eslint-disable(?:-next-line|-line)?(?=\s|$)/u;
const NESTED_CONFIG = /\/eslint\.config\.[cm]?[jt]s$/u;
const SEPARATOR = /\s-{2,}\s/u;
const PLACEHOLDER = /^(?:todo|tbd|fixme|n\/a|no reason|skip (?:this )?(?:rule|check)|needed for lint)(?:\b|$)/iu;
const require = createRequire(import.meta.url);

/**
 * Validates a concrete explanation for a named external rule exception.
 * @param {string} explanation directive description
 * @returns {boolean}
 */
function hasExplanation(explanation) {
  return explanation.length >= 12 && (explanation.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) >= 3 && !PLACEHOLDER.test(explanation);
}

/**
 * Checks the contents of a parser comment for an ESLint disable directive.
 * @param {string} value comment body
 * @param {Set<string>} protectedRules all rule IDs configured by the Keel preset
 * @returns {string | undefined}
 */
function directiveError(value, protectedRules) {
  const directive = value.trimStart();
  const label = DISABLE.exec(directive);
  if (!label) return undefined;
  const rest = directive.slice(label[0].length);
  const separator = SEPARATOR.exec(rest);
  const names = separator ? rest.slice(0, separator.index) : rest;
  const rules = names.split(",").map((name) => name.trim().replace(/^(['"]?)(.*)\1$/su, "$2")).filter(Boolean);
  if (rules.length === 0) return "eslint-disable must name the rules it disables.";
  const frameworkRules = rules.filter((rule) => protectedRules.has(rule));
  if (frameworkRules.length > 0) return `Framework rules (${frameworkRules.join(", ")}) require an ADR and a versioned ESLint config exception.`;
  const explanation = separator ? rest.slice(separator.index + separator[0].length).trim() : "";
  if (!hasExplanation(explanation)) return "eslint-disable needs a specific explanation after '--'.";
  return undefined;
}

/**
 * Checks directives in one JS/TS file using comments from the framework parser.
 * @param {string} absolute absolute path for parser language selection
 * @param {string} file repository-relative path for diagnostics
 * @param {Set<string>} rules framework rule IDs
 * @param {typeof import("typescript-eslint").parser} parser framework JS/TS parser
 * @returns {string[]}
 */
function checkFile(absolute, file, rules, parser) {
  if (!fs.existsSync(absolute)) return [];
  const text = fs.readFileSync(absolute, "utf8");
  if (!text.includes("eslint-disable")) return [];
  try {
    const ast = parser.parseForESLint(text, { filePath: absolute, comment: true, loc: true, ecmaFeatures: { jsx: true } }).ast;
    return ast.comments.flatMap((comment) => {
      const error = directiveError(comment.value, rules);
      return error ? [`${file}:${comment.loc.start.line}: ${error}`] : [];
    });
  } catch (error) {
    return [`${file}: unable to check ESLint directives: ${error.message}`];
  }
}

/**
 * Finds configuration files that would replace the preset for their folder: since version 10 ESLint
 * uses the configuration closest to each file.
 * @param {string[]} files tracked files
 * @param {string[]} allowed globs of reviewed exceptions
 * @returns {string[]} errors
 */
function nestedConfigErrors(files, allowed) {
  return files
    .filter((file) => NESTED_CONFIG.test(file) && !matchesAny(file, allowed))
    .map((file) => `${file}: ESLint would use this file instead of the preset for its folder (SEC-A3). Move its settings to the root eslint.config, under "files".`);
}

/**
 * Checks disable directives and nested configurations in Git-tracked files.
 * @param {{ cwd: string, config?: { lint: { nestedConfigs: string[] } } }} context repository root and agreed settings
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkEslintDisables({ cwd, config = DEFAULT_CONFIG }) {
  const result = createResult("eslint-disables");
  const { parser } = require("typescript-eslint");
  const { createConfig, SOURCE_FILES } = require("../eslint/index.mjs");
  const rules = new Set(createConfig({ typed: true }).flatMap((entry) => Object.keys(entry.rules ?? {})));
  const tracked = trackedFiles(cwd).filter((file) => !file.split("/").includes("node_modules"));
  const files = tracked.filter((file) => matchesAny(file, SOURCE_FILES));
  result.errors.push(...nestedConfigErrors(tracked, config.lint.nestedConfigs));
  result.errors.push(...files.flatMap((file) => checkFile(path.join(cwd, file), file, rules, parser)));
  result.notes.push(`${files.length} tracked JS/TS file(s) checked for ESLint disable directives.`);
  return result;
}
