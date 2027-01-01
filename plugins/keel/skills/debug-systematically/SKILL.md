---
name: debug-systematically
description: Find the root cause before changing any code, then close the fix with a failing regression test. Use for any bug, failing test, failing lint, typecheck, Keel check or CI job, or unexpected behaviour, before proposing a fix. Not for new behaviour (use guided-change).
---

# Systematic debugging

Rules: `.framework/standards/core/05-testing.md` (TST-2, TST-7), `07-security.md` (SEC-A3). Adapted from Superpowers (MIT, see `NOTICE.md`).

```
NO FIX WITHOUT A ROOT CAUSE, NO BUG FIX WITHOUT A REGRESSION TEST
```

Guessing is slower than investigating, even for "obvious" bugs and under time pressure. Finish each phase before the next.

When a user reports a new bug, start with `guided-change`. During planning limit sections 1–3 to read-only evidence and stop before writing or running mutating probes. Section 4 is for approved execution or a failure within an already authorized step.

## 1. Root cause
1. **Read the error completely**: message, stack trace, file and line, rule ID of a failed check.
2. **Reproduce it** with the narrowest command: one test (`pnpm --filter <app> exec vitest run <file> -t "<name>"`), one check (`pnpm exec keel-check <check> --base origin/main`), one request. Not reproducible → gather more data; do not guess.
3. **Check what changed**: `git diff origin/main...HEAD`, recent commits, dependencies, generated code freshness (`pnpm exec keel codegen --check`, which reports drift without rewriting files), environment.
4. **Find where it breaks across layers** (UI → hook → API client → route → service → domain → repository → database): check the data entering and leaving each layer once, then investigate only the layer where it goes wrong. Remove temporary logging before committing, and never log secrets or personal data (SEC).
5. **Trace backwards** from the bad value to where it originates. Fix at the source, not where it shows up.

## 2. Compare
Find similar code that works (the closest feature, its tests, the profile's example) and list every difference, however small. Read a reference implementation completely before copying its pattern.

## 3. One hypothesis at a time
State it: "The cause is X because Y." Test it with the smallest change, one variable at a time. Wrong → form a new hypothesis; do not stack fixes. When you do not understand something, say so and look it up or ask.

## 4. Fix with a regression test
1. **Write the failing test first** with the `tdd` skill: it reproduces the bug at the lowest layer that shows it, is named after the correct behaviour, and fails for the bug's reason. Commit it: `test(<area>): reproduce <bug>`.
2. **Update the spec** when the expected behaviour was missing or wrong in `docs/features/<feature>.md`: add or fix the acceptance criterion or rule there. No separate bug document.
3. **Fix the root cause once.** No unrelated improvements or refactoring in the same commit: `fix(<area>): <what was wrong>`.
4. **Verify** with `verify-done`: the new test passes, then the full suite and the gate that failed (lint, typecheck, `keel-check all`).

A failure with no product behaviour behind it (a lint error, a stale generated file, a CI configuration mistake) closes with the failing gate passing again. If its cause was a code defect, that defect still gets a regression test.

## When the fix does not work
Stop and go back to phase 1 with what you learned. After three failed fixes, stop fixing: each fix revealing a new problem elsewhere means the design is wrong. Report what you tried to the user and propose a design change (an ADR with `write-adr` if it is structural).

Truly external or timing-dependent causes: record what you investigated, handle the failure (timeout, retry with limit, clear error) and add a test for that handling. A flaky test is fixed, or quarantined through an issue with an owner and a date (TST-7).

## Red flags: back to phase 1
"Quick fix now, investigate later", "let's just try changing X", several changes before one test run, "I'll test it by hand", a fix proposed before tracing the data, "one more attempt" after two failures. Disabling a rule, skipping or weakening a test, or editing generated code to get green is forbidden (TST-7, SEC-A3, API-2).
