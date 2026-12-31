# 0014 — Keel's own complexity and duplication rules

**Status** Accepted · 2026-12-31 · **Deciders:** @simocontini

## Context
CPX-1 and CPX-8 used two rules of `eslint-plugin-sonarjs`. Its `package.json` declares LGPL-3.0, but the `LICENSE` file in the package is the Sonar Source-Available License. That text allows only purposes that exclude using AI outside the program to interpret the data it provides. Keel shows lint results to coding agents, and its MIT licence invites others to do the same.

## Options
1. Keep the plugin and ask SonarSource which licence applies. Keel would depend on an answer from a third party, and every user would inherit the doubt until then.
2. Use the core ESLint rule `complexity`. It counts paths, ignores nesting and has no equivalent for duplicated bodies.
3. Write both rules in Keel from the public definition of the metric.

## Decision
Option 3. The definition is part of the standard, the expected scores in the tests are worked out by hand, and no code of the plugin is used.

## Consequences
- One dependency less, and only permissive licences among the production dependencies.
- Keel maintains about 200 more lines. Scores can differ by a point from the previous tool, so two functions of the framework were simplified.
- Rule names change from `sonarjs/` to `keel/`.

## Rules affected
CPX-1, CPX-8, DEP-3. The limits do not change.
