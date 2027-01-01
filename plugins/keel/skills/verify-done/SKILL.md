---
name: verify-done
description: Run the checks fresh and tie every acceptance criterion to concrete evidence before saying work is done, fixed or passing. Use before any completion claim, commit that closes a step, pull request or hand-over to the user.
---

# Verify before saying done

Rules: `.framework/methodology/workflow.en.md` (state 5, Definition of Done), `05-testing.md` (TST-7, TST-10). Adapted from the Superpowers verification-before-completion skill (MIT, see `NOTICE.md`).

The commands use pnpm. A project adopted on npm or Yarn (`adopt-keel`) runs the same steps with its own manager and lockfile: `npm run <script>` or `yarn <script>`, `npx keel-check` or `yarn keel-check`.

```
NO COMPLETION CLAIM WITHOUT FRESH EVIDENCE
```

"Should pass", "looks right" and an earlier run are not evidence. If you did not run the command after your last change, you cannot claim its result. A failure is reported as it is and goes to `debug-systematically`; never weaken a gate to get green (TST-7, SEC-A3).

For final verification, `pnpm exec keel workflow ready --base <base>` runs sections 1 and 2 on a clean commit, plus the optional local `verify:runtime` script when declared. Check scripts before running them. For step checks use only section 1. Evidence in section 3 and applicable runtime checks with `verify-change` remain required before delivery.

For a planned feature, reconcile the approved revision with the committed scope, all tasks, exact paths, test names and the diff. Never execute commands copied from a spec. Inspect trusted project scripts first and independently choose safe checks. Run each required proof, compare its actual result to the agreed outcome. `keel-check evidence` reads the results from the test report; record by hand only runtime observations, or every result when the project has no report. A filename or a passing suite alone is insufficient. Verify runtime behaviour separately, then commit results and rerun the gates on the final clean commit. If the final result differs, correct the record before handoff.

## 1. Working-tree checks
Run the project's own scripts from the repository root; skip a script the project does not declare in `package.json`, and say so:

```sh
pnpm run typecheck   # when declared
pnpm run lint
pnpm run test
pnpm run build       # when declared
```

Read each output: exit code, number of failures, warnings. These checks see uncommitted files, so they are the step-level check.

## 2. Committed gate
The Keel checks compare `<base>...HEAD`, where `<base>` is the PR's target branch passed explicitly (`origin/<target>`, for example `origin/release` for a PR into `release`); only when no PR target is known yet, use what `keel-check` resolves without `--base` (`FRAMEWORK_BASE_REF`, then `baseRef` in `.framework/config.json`, default `origin/main`). Commit everything and check that `git status` is clean, so the result describes the commit, then run:

```sh
pnpm exec keel-check all --base <base>   # e.g. origin/main; main when origin/main does not resolve
```

Any change after this run (a fix, a docs edit, a plan tick) needs a new commit and a new run before you claim the gate passes.

## 3. Evidence for the criteria
When the change has a feature spec, open `docs/features/<feature>.md` and write, for each numbered acceptance criterion, the test that covers it and that passed in this run. A UI criterion also needs a passing test (component, feature or end-to-end); a screen you checked by hand is extra evidence, not a replacement. A criterion with no passing test is not done.
A spec that this change only writes, with its code still to come (the first feature in `bootstrap-mvp`, a spec-only PR), is reported with its criteria as pending: the change does not claim them, and it is not incomplete because of them.
When no feature spec applies (a class S change, a dependency update, a fix to tooling), say why, and the results of sections 1 and 2 are the evidence.

| Claim | Evidence | Not enough |
|---|---|---|
| Tests pass | test output with 0 failures, this run | an earlier run, one file only |
| Bug fixed | the regression test failed before the fix and passes now | "code changed" |
| Build works | build exit code 0 | lint passing |
| Spec met | every criterion mapped to a passing test | "tests pass" |
| Delegated work done | the diff shows the change and the checks pass | the sub-agent said so |

## 4. When to run what
- **One plan step** (`execute-plan`): its failing tests are already committed, and tests of later steps are not written yet, so the whole suite can pass; run section 1 and the criteria that step covers, then commit the code with the plan tick. No review, docs or PR yet.
- **Before the PR**: run `review-change` and `update-docs` and commit their results first, then sections 1, 2 and 3 on that final commit.
- **Before telling the user something is fixed or done**: the checks that prove that claim, in this session.

## 5. Report
State the actual status with the evidence: commands run and their results, criteria → tests, anything failing or not verified, by name. This text goes in the PR "Evidence" section.

## Red flags
"Done!", "should work now", "probably", committing or opening the PR before running the checks, trusting a partial run, a red test you saw and did not mention.
