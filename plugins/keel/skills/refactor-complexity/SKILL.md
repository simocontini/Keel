---
name: refactor-complexity
description: Bring functions over the cognitive complexity or size limits back under them without changing behaviour. Use when lint reports keel/cognitive-complexity, max-depth, max-lines-per-function or max-params, or when asked to simplify a function. Not for changing behaviour (use guided-change) or moving modules (use architecture-design).
---

# Refactor for complexity

Rules: `.framework/standards/core/03-complexity.md` (CPX-1…7, CPX-R1…R5).

1. Measure: `pnpm exec eslint <file>`; note the score of each function over the limit.
2. Safety net: find tests exercising the function. If none, write a **characterization test** (record current outputs on 3–5 realistic inputs, including edge cases) and commit it alone: `test(<area>): characterize <function>`.
3. Pick techniques in this order: guard clauses/early return → named predicates → split by responsibility (one function per phase, linear orchestrator) → declarative tables (handler maps, extractor lists) → schemas with transforms for normalization.
4. Every new helper is ≤ 15 as well, documented (CMT-1), named verb-first. Do not move complexity into inline callbacks.
5. Keep public signatures unchanged.
6. Re-run lint and the tests with `verify-done`: outputs must be identical (golden/characterization tests byte-identical).
7. Commit: `refactor(<area>): reduce complexity of <function> (<before> → <after>)`, one function or cohesive group per commit. A bug discovered on the way → `debug-systematically`, then a separate `fix` commit with its regression test.
8. Docs: one line in `CHANGELOG.md` is usually enough (`update-docs`).
