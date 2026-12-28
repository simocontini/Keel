---
name: review-change
description: Review your own diff against the spec and the Keel standards (layers, naming, complexity, comments, tests, API contract, UI, security) and fix the findings before opening the pull request. Use before verify-done's final checks and before opening or updating any pull request with code changes.
---

# Review the change before the PR

Rules: `.framework/standards/core/` and the profile. The human review still follows: this pass makes it shorter, it does not replace it (GIT-1, SEC-A7).

In delivery mode, commit only the intended changes first and check that `git status` is clean. In review-only mode, include requested working-tree changes and never commit. Then read the diff as a reviewer who has not seen your reasoning: `git diff <base>...HEAD`, where `<base>` is the PR's target branch passed explicitly (`origin/<target>`, for example `origin/release` for a PR into `release`); only when no PR target is known yet, use what `keel-check` resolves without `--base` (`FRAMEWORK_BASE_REF`, then `baseRef` in `.framework/config.json`, default `origin/main`). Output a table: finding, rule ID, file:line, severity (high/medium/low), fix.

In review-only mode, read the diff, report findings with severity, file, line, impact and suggested remedy, and stop before section 4. During `deliver-change`, leave the final verification and PR to that caller.

## 1. Against the spec
- Every numbered acceptance criterion in `docs/features/<feature>.md` has a test in the diff or already in the repository; nothing outside the spec was built. In a spec-only change (no code for it yet, as in `bootstrap-mvp`) the criteria stay pending: check instead that each one is observable and testable. Setup that `bootstrap-mvp` or `adopt-keel` commits with it (scaffold, design system, framework files) is reviewed against the standards, not against the feature spec. A change with no feature spec (a dependency update, an infrastructure or framework change) states in the PR why no spec applies and is reviewed against the standards only.
- The spec, its plan and the code tell the same story; a decision taken while coding is recorded in the spec.

## 2. Against the standards
- **Architecture** (ARC): domain pure, routes thin, I/O only in repositories, UI components driven by props; imports respect the layer map.
- **Naming** (NAM): verb-first functions, boolean prefixes, domain names from the glossary, English.
- **Complexity** (CPX): functions ≤ 15, no duplicated function bodies; over the limit → `refactor-complexity`.
- **Comments** (CMT): JSDoc on exported functions, no commented-out code.
- **Tests** (TST): tests written first and seen failing (commit order), behaviour names, no skipped or weakened test, deterministic.
- **API** (API): contract changed first, generated code not edited and fresh, every response with an example and the problem format.
- **Database** (DB): versioned, immutable migrations; tenant key and constraints.
- **UI** (UI): shared components and design tokens only.
- **Errors** (ERR): typed errors, no swallowed exceptions, no stack traces in responses.
- **Dependencies** (DEP): no unapproved new package.

## 3. Security
Run `security-review` with the same `<base>` for class M and L changes, and whenever the diff touches input, authorization, secrets, uploads, logging or AI calls.

## 4. Fix and recheck
Fix high and medium findings now, each with its test when it changes behaviour (`tdd`; a bug found here goes through `debug-systematically`). List low findings you leave in the PR. Then run `update-docs` and commit. Review the fix and documentation commit again from step 1 with the same base (only its new changes need fresh findings), fixing and committing until a pass finds no high or medium finding, and return the findings table for the final `verify-done` on that commit. Never open a PR during review.

## Red flags
Reviewing from memory instead of the diff; marking your own finding as accepted risk (that needs an ADR approved by a human); "the human reviewer will catch it".
