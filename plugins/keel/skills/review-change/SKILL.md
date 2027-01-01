---
name: review-change
description: Review your own diff against the spec and the Keel standards (layers, naming, complexity, comments, tests, API contract, UI, security) and fix the findings before the pull request. Use before verify-done's final checks, or when asked to review a change. Not for security alone (use security-review), nor for running the checks (use verify-done).
---

# Review the change before the PR

Rules: `.framework/standards/core/` and the profile. A person still reviews: this pass makes that review shorter.

- **In `deliver-change`**: commit the intended changes, check that `git status` is clean, then do every section. That skill takes care of the final verification and the PR.
- **Review only**: include uncommitted changes if asked, never commit, and stop after section 3.

Read `git diff <base>...HEAD` (`<base>` as in `verify-done` section 2) like someone who has not seen your reasoning, not from memory. Write a table: finding, rule ID, file:line, severity (high, medium, low), fix.

## 1. Against the spec
- Every criterion has a test and nothing outside the spec was built. In a spec without code, each criterion can be observed and tested.
- Spec, plan and code tell the same story, including decisions taken while coding.
- Without a feature spec the PR says why, and only the standards apply. This includes the setup committed by `bootstrap-mvp` or `adopt-keel`.

## 2. Against the standards
- **Architecture**: pure domain, thin routes, I/O only in repositories, UI driven by props, imports follow the layer map.
- **Naming**: verbs for functions, prefixes for booleans, glossary terms, English.
- **Complexity**: ≤ 15, no duplicated function; otherwise `refactor-complexity`.
- **Comments**: JSDoc on exports, no commented-out code.
- **Tests**: written first (commit order), named after behaviour, deterministic, none skipped or weakened.
- **API**: contract first, generated code fresh and untouched, examples and problem format.
- **Database**: versioned, immutable migrations; tenant key and constraints.
- **UI**: shared components and design tokens only.
- **Errors**: typed, none swallowed, no stack traces in responses.
- **Dependencies**: no unapproved package.

## 3. Security
Run `security-review` with the same base for classes M and L, and whenever the diff touches input, authorization, secrets, uploads, logging or AI calls.

## 4. Fix and repeat
Fix high and medium findings now, with a test when behaviour changes (`tdd`; `debug-systematically` for a bug). Only an ADR approved by a person accepts a risk. List the low findings you leave. Run `update-docs`, commit, and review the new changes until a pass finds nothing high or medium. Return the table.
