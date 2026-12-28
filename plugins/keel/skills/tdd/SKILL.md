---
name: tdd
description: Write the failing test first, then the smallest code that passes it, then refactor, driven by the acceptance criteria in docs/features/<feature>.md. Use before writing implementation code for any feature, endpoint or behaviour change (workflow states 3–4), and for the regression test of a bug fix after debug-systematically has found its cause.
---

# Test-driven development

Rules: `.framework/standards/core/05-testing.md` (TST-1, TST-2, TST-7, TST-8, TST-9). Adapted from Superpowers (MIT, see `NOTICE.md`).

```
NO PRODUCTION CODE WITHOUT A TEST THAT FAILED FIRST
```

If you watched no test fail, you do not know that the test checks the right thing. Code written before its test is deleted and rewritten from the test, not kept as a reference. Exceptions (generated code, configuration, a throwaway prototype) need the user's agreement.

## 1. Start from the spec
1. Open `docs/features/<feature>.md`. It is the only specification: do not write a separate plan, task list or test list.
2. Each acceptance criterion ("Given … when … then …") becomes at least one test. A criterion you cannot turn into a test is vague: rewrite it in the spec first and tell the user.
3. A behaviour you need that no criterion or rule covers goes into the spec ("Acceptance criteria" or "Rules and edge cases") before its test.
4. For a bug fix, the input is the reproduction from `debug-systematically`, not a criterion.
5. When the spec has a `## Plan` with real steps (from `plan-work`), follow them in order and tick each one when its tests pass. Follow the approved dependencies. A template placeholder is incomplete. For a feature ask for the complete agreement before coding. Run one red and green cycle per new behaviour and link the exact test title to its proof.

Work from the inside out, one layer at a time: domain → service → HTTP (after the contract and `keel codegen`) → UI. Never write tests for generated code.

## 2. Red: write one failing test
- One behaviour per test, named after it: `it("rejects an empty note title")` (TST-9). An "and" in the name means two tests.
- Assert visible behaviour: return values, the HTTP status and body, what the user sees. Never assert that a mock was called when the real result can be checked.
- Mock only at external boundaries (network, clock, random): inject them (TST-8). Needing to mock everything means the code is too coupled.
- Before writing it, name the production change that would make it fail. If there is none, the test checks nothing.

## 3. Verify red (mandatory)
Run only that test with its package's runner, for example `pnpm --filter <app> exec vitest run <file> -t "<name>"`. It must **fail**, not error, and fail because the behaviour is missing:
- passes at once → it tests existing behaviour; fix the test, unless it deliberately covers behaviour the change keeps (for example an existing role check that a changed endpoint must still enforce): then name that in the commit and keep it as coverage;
- errors (import, typo, setup) → fix the error and run again until it fails for the right reason.

## 4. Green: the smallest code that passes
Write only what the test needs, in the layer the profile assigns. No options, parameters or features the tests do not ask for. Run the test again, then the whole suite (`pnpm run test`): other failures are fixed now or reported by name, including ones you did not cause. Never change the test to make it pass.

## 5. Refactor while green
Remove duplication, improve names, extract helpers, keep complexity ≤ 15 (`refactor-complexity`). Run the tests after each step. Do not add behaviour while refactoring.

## 6. Repeat and commit
Next criterion, next failing test. Commit the failing tests before the code that makes them pass, `test(<feature>): …` then `feat(<feature>): …` or `fix(<area>): …`: the commit order is the TST-2 evidence. In the PR, map each acceptance criterion to its tests.

## Red flags: stop and start over
"Too simple to test", "I'll add tests after", "I already tested it by hand", "keep this code as a reference", "deleting it wastes time", "it's the spirit, not the ritual", a test for new or changed behaviour that passed at once, a failure you cannot explain. Tests written after the code pass at once and prove nothing. Weakening, skipping or deleting a test to get green is forbidden (TST-7).

## Done when
Confirm with `verify-done` before saying so:
- [ ] Every acceptance criterion in the spec has a test, and every new exported function is covered.
- [ ] You watched each test for new or changed behaviour fail for the expected reason before implementing.
- [ ] The full suite passes with clean output (no unexpected warnings or errors).
- [ ] Edge cases and error paths in the spec's rules are tested.

When stuck: write the call you wish existed and its assertion first; a test that is hard to write signals a design that is hard to use, so simplify the interface.
