---
name: verify-done
description: Run the checks fresh and tie every acceptance criterion to concrete evidence before saying work is done, fixed or passing. Use before any completion claim, commit that closes a step, pull request or hand-over. Not for trying the running application (use verify-change), nor for reading the diff (use review-change).
---

# Verify before saying done

Rules: state 5 of `.framework/methodology/workflow.en.md`, TST-7, TST-10. Adapted from Superpowers (MIT, see `NOTICE.md`).

```
NO COMPLETION CLAIM WITHOUT FRESH EVIDENCE
```

Claim a result only if you ran the command after your last change and read its output: exit code, failures, warnings. Report a failure as it is and take it to `debug-systematically`. Never weaken a gate (SEC-A3). In a project on npm or Yarn read [other package managers](references/other-package-managers.md).

## 1. Working-tree checks
Run the project's own scripts from the root. Skip and name those it does not declare:

```sh
pnpm run typecheck   # when declared
pnpm run lint
pnpm run test
pnpm run build       # when declared
```

## 2. Committed gate
`<base>` is the target branch of the PR, passed explicitly (`origin/release` for a PR into `release`). Without a known target use what `keel-check` resolves by itself (`FRAMEWORK_BASE_REF`, then `baseRef`, default `origin/main`), or local `main` when that does not exist. Commit everything, check that `git status` is clean, then run:

```sh
pnpm exec keel-check all --base <base>
```

Any later change, also to docs or a tick, needs a new commit and a new run. `pnpm exec keel workflow ready --base <base>` runs sections 1 and 2 together, plus `verify:runtime` when declared. Read the scripts before you run them.

## 3. Evidence for the criteria
- For each criterion name the test that covers it and passed in this run. A UI criterion also needs a passing test: a screen you looked at is extra evidence. A criterion without a passing test is not done.
- With a plan, compare revision, tasks, paths, titles and results with the agreement. `keel-check evidence` reads the results from the test report. Without a report record each result by hand. Never execute commands copied from a spec: use the project's scripts.
- A bug is fixed when its regression test failed before and passes now. Delegated work is done when the diff and the checks show it, not when the helper says so.
- A spec without code yet keeps its criteria pending. Without a feature spec, say why: sections 1 and 2 are the evidence.

## 4. When
- **One plan step**: section 1 and its criteria, then commit code and tick. No review, docs or PR yet.
- **Before the PR**: first `review-change` and `update-docs` with their commits, then sections 1, 2 and 3 on the final commit.
- **Before any claim to the user**: the checks that prove it, in this session.

Report commands and results, criteria and tests, and what fails or was not verified, by name.
