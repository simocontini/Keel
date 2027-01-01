---
name: tdd
description: Write the failing test first, then the smallest code that passes it, then refactor, driven by the acceptance criteria in docs/features/<feature>.md. Use before writing code for any feature, endpoint or behaviour change, and for the regression test of a bug whose cause is known. Not for finding the cause of a failure (use debug-systematically).
---

# Test-driven development

Rules: TST-1, TST-2, TST-7, TST-8, TST-9. Adapted from Superpowers (MIT, see `NOTICE.md`).

```
NO PRODUCTION CODE WITHOUT A TEST THAT FAILED FIRST
```

Code written before its test is deleted and written again from the test. Generated code, configuration and throwaway prototypes are exceptions the user has to agree to.

## 1. Start from the spec
- `docs/features/<feature>.md` is the only specification. Each criterion becomes at least one test. Rewrite a criterion you cannot test, and add a missing one, in the spec first and tell the user.
- Follow the tasks of `plan-work` in order and use the exact test titles of its proofs. For a feature, a placeholder plan is not an agreement: ask for the complete one.
- For a bug, start from the reproduction of `debug-systematically`.
- Go from the inside out: domain, service, HTTP (after the contract and `keel codegen`), UI. Generated code gets no tests.

## 2. Red
- One behaviour per test, named after it: `it("rejects an empty note title")`.
- Take the expected value from the spec, never from your code. Assert what can be seen: a result, an HTTP status and body, what the user reads. Do not assert that a mock was called when the real result can be checked.
- Mock only external boundaries (network, clock, random), injected.
- Name the change to the code that would make the test fail. If there is none, the test checks nothing.

Run only that test, for example `pnpm --filter <app> exec vitest run <file> -t "<name>"`. It must **fail** because the behaviour is missing, not because of an import or a typo. If it passes at once it describes existing behaviour: correct it, unless it protects behaviour that the change keeps; then say so in the commit.

## 3. Green
Write only what the test needs, in the layer the profile assigns. Run the test, then the whole suite. Fix other failures or report them by name, also those you did not cause. Never change, skip or weaken a test to get green (TST-7).

## 4. Refactor and commit
Remove duplication, improve names and keep complexity ≤ 15 (`refactor-complexity`), without new behaviour. Commit the failing tests, `test(<feature>): …`, before the code, `feat(<feature>): …` or `fix(<area>): …`: the order is the evidence for TST-2.

Repeat for the next criterion. At the end every criterion, edge case, error path and new exported function has a test you saw fail, and the suite is clean. Confirm with `verify-done`. A test that is hard to write points to an interface that is hard to use: simplify it.
