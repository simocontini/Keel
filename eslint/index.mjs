/**
 * @keel/ai-framework ESLint preset.
 *
 * Usage (eslint.config.mjs of a consumer project):
 *   import { createConfig } from "@keel/ai-framework/eslint";
 *   export default createConfig({ typed: true, tsconfigRootDir: import.meta.dirname });
 *
 * Every rule here maps to a rule ID in standards/ (see standards/README.md).
 * All rules are "error": the framework is blocking by design (ADR-0002).
 */
import tseslint from "typescript-eslint";
import manifest from "../package.json" with { type: "json" };
import { layerBoundaries } from "./layers.mjs";
import { namingRules, typedNamingRules } from "./naming.mjs";
import cognitiveComplexity from "./rules/cognitive-complexity.mjs";
import configEnv from "./rules/config-env.mjs";
import filenameCase from "./rules/filename-case.mjs";
import layerImports from "./rules/layer-imports.mjs";
import noIdenticalFunctions from "./rules/no-identical-functions.mjs";
import requireDocComment from "./rules/require-doc-comment.mjs";
import testAssertions from "./rules/test-assertions.mjs";
import uiTokens from "./rules/ui-tokens.mjs";

export const plugin = {
  meta: { name: "keel", version: manifest.version },
  rules: {
    "cognitive-complexity": cognitiveComplexity,
    "config-env": configEnv,
    "filename-case": filenameCase,
    "layer-imports": layerImports,
    "no-identical-functions": noIdenticalFunctions,
    "require-doc-comment": requireDocComment,
    "test-assertions": testAssertions,
    "ui-tokens": uiTokens,
  },
};

export const SOURCE_FILES = ["**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"];
export const TEST_FILES = ["**/*.{test,spec}.{ts,tsx,js,jsx,mjs}", "**/{test,tests,__tests__,e2e}/**"];
export const DEFAULT_IGNORES = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.next/**",
  "**/generated/**",
  "**/*.d.ts",
];

/** Rules on size and complexity (standard CPX). */
const complexityRules = {
  "keel/cognitive-complexity": ["error", 15],
  "max-depth": ["error", 3],
  "max-params": ["error", 4],
  "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
  "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true, IIFEs: true }],
  "max-nested-callbacks": ["error", 3],
  "keel/no-identical-functions": "error",
};

/** Rules on correctness and security that need no type information (standards SEC, QLT). */
const safetyRules = {
  eqeqeq: ["error", "always", { null: "ignore" }],
  "no-var": "error",
  "prefer-const": "error",
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
  "no-console": ["error", { allow: ["warn", "error"] }],
  "no-debugger": "error",
  "no-alert": "error",
  "no-param-reassign": ["error", { props: false }],
  "@typescript-eslint/no-explicit-any": "error",
  "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": "allow-with-description" }],
  "@typescript-eslint/no-non-null-assertion": "error",
  "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
};

/** Rules that need type information; enabled with `typed: true`. */
const typedRules = {
  "@typescript-eslint/no-floating-promises": "error",
  "@typescript-eslint/no-misused-promises": "error",
  "@typescript-eslint/await-thenable": "error",
  "@typescript-eslint/switch-exhaustiveness-check": "error",
};

/**
 * Builds the flat-config array for a project.
 * @param {object} [options]
 * @param {boolean} [options.typed=false] enable type-aware rules (needs a tsconfig)
 * @param {string} [options.tsconfigRootDir] root dir for the TypeScript project service
 * @param {string[]} [options.ignores] extra ignore globs
 * @param {boolean} [options.layers=true] enforce the ts-fullstack layer boundaries
 * @param {import("./layers.mjs").LayerOptions} [options.layerOptions] module lists used by the boundaries
 * @returns {import("eslint").Linter.Config[]}
 */
export function createConfig(options = {}) {
  const { typed = false, tsconfigRootDir, ignores = [], layers = true, layerOptions = {} } = options;
  const parserOptions = typed
    ? { ecmaFeatures: { jsx: true }, projectService: true, tsconfigRootDir }
    : { ecmaFeatures: { jsx: true } };
  return [
    { ignores: [...DEFAULT_IGNORES, ...ignores] },
    {
      files: SOURCE_FILES,
      languageOptions: { parser: tseslint.parser, parserOptions },
      plugins: { "@typescript-eslint": tseslint.plugin, "keel": plugin },
      linterOptions: { reportUnusedDisableDirectives: "error" },
      rules: {
        ...complexityRules,
        ...safetyRules,
        "@typescript-eslint/naming-convention": ["error", ...namingRules, ...(typed ? typedNamingRules : [])],
        "keel/filename-case": "error",
        ...(typed ? typedRules : {}),
      },
    },
    {
      files: ["**/*.{tsx,jsx}"],
      rules: { "max-lines-per-function": ["error", { max: 150, skipBlankLines: true, skipComments: true }] },
    },
    {
      files: ["**/*.{ts,mts,cts,js,mjs}"],
      ignores: [...TEST_FILES, "**/*.config.*", "**/scripts/**"],
      rules: { "keel/require-doc-comment": "error" },
    },
    ...(layers ? layerBoundaries(layerOptions) : []),
    {
      files: ["**/features/**/*.{tsx,jsx}", "**/app/**/*.{tsx,jsx}"],
      ignores: TEST_FILES,
      rules: { "keel/ui-tokens": "error" },
    },
    {
      files: TEST_FILES,
      rules: {
        "max-lines-per-function": "off",
        "keel/test-assertions": "error",
        "max-nested-callbacks": ["error", 5],
        "max-lines": ["error", { max: 800, skipBlankLines: true, skipComments: true }],
        "@typescript-eslint/no-non-null-assertion": "off",
        "no-console": "off",
      },
    },
    {
      files: ["**/scripts/**", "**/bin/**"],
      rules: { "no-console": "off" },
    },
  ];
}

export default createConfig;
