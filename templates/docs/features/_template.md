# <Feature name>

Copy this file to `docs/features/<feature>.md`, where `<feature>` is the folder name under
`features/`. Write it and commit it before or with the first code change of the feature:
`keel-check specs` fails otherwise (DOC-3, TST-2). Files whose name starts with `_` are not checked.

## Purpose
One or two sentences: who uses the feature and what it lets them do.

## Roles
Who can see and do what. Name the permission checked by the server.

## Acceptance criteria
Each item is a testable sentence and maps to at least one test. Keep the numbers stable: the plan and the tests refer to them.

1. Given <context>, when <action>, then <observable result>.
2. Given <context>, when <action>, then <observable result>.

## Rules and edge cases
Business rules, limits, empty and error states.

## API operations
The `operationId`s from `packages/api-spec` this feature uses, or "None: <reason>" (API-10).

## UI
Page pattern (list, detail, form, settings, dashboard) and the shared components it composes.

## Plan
Save the agreed steps here during execution, after the planning checkpoint. For each criterion name a test and an observable result. A bootstrap spec can omit this section until implementation.

- [ ] 1. <step and affected files> (criteria 1, 2) — <test, command or action> → <expected outcome>

For long changes record prerequisites, risks, rollback, phase exit checks and the next step on handoff. Keep observed evidence in the PR.
