---
name: new-feature
description: Put an agreed feature in the right layers, files and tests of the Keel profile. Use in execute-plan, or to route a new feature request to guided-change. Not for HTTP operations (use new-endpoint) or schema changes (use new-migration), which it calls.
---

# Implement a feature

For a fresh request start with `guided-change` and `plan-work`. Called by `execute-plan`, apply only the section you need.

## 1. Specify
- The spec is `docs/features/<feature>.md`, named like the folder under `features/` (`write-spec`). Commit it before or with the first code: `keel-check specs` fails on a later one, unless it already had criteria at the merge base (DOC-3).
- Backend involved: `new-endpoint` sections 2–3, contract first. Schema involved: `new-migration`.

## 2. Test first
Use `tdd`, one step at a time, so that every step ends green.
- Domain rules: unit tests in `features/<feature>/domain/` (frontend) or `domain/` (backend).
- Endpoints: integration tests with the cases of `new-endpoint` section 4.
- UI: component tests through what the user sees.

## 3. Implement
```
features/<feature>/
  domain/<feature>.ts          pure rules (no React/API/browser)
  hooks/use<Feature>Page.ts    data via generated hooks, URL state, derived values, actions
  components/*.tsx             props in, markup out
  <Feature>Page.tsx            compose only (~80 lines)
```
Backend: `routes/` thin → `services/` use case → `domain/` rules → `repositories/` data.

Compose the UI from `shared/ui` (and `docs/design-system` when present) with semantic tokens only: no raw controls, literal colours or arbitrary Tailwind values (UI-3). A missing component goes to `shared/ui` first, with its test. Extract and reuse duplicated functions (CPX-8).

## 4. Return
Report the evidence of the step to `execute-plan`. Failures go to `debug-systematically`. `deliver-change` runs `review-change`, `update-docs` and `verify-done` once, for the whole change.
