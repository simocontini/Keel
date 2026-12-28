---
name: new-feature
description: Apply Keel contracts, tests and layer conventions to an agreed feature. Use after guided-change approves a feature plan, or route a new request to guided-change first.
---

# Implement a feature

## 0. Intake
For a fresh request enter `guided-change` and follow it through handoff. Do not start a second workflow. When called by `execute-plan`, apply only the requested sections below.

## 1. Analyze
Check the agreed scope and the closest feature against the profile and `.framework/methodology/workflow.en.md`. Return to `plan-work` and obtain approval if the scope has changed.

## 2. Specify
1. Write the spec with `write-spec`. If `docs/features/<feature>.md` (the folder name under `features/`) already exists, keep its agreed criteria and plan and update it; otherwise copy `docs/features/_template.md` there. Fill purpose, roles, acceptance criteria, rules, edge cases, API operations and UI pattern. A new spec, or one that had no acceptance criteria at the merge base, is committed before or with the first code change: `keel-check specs` fails otherwise (DOC-3). For a planned change, even to an existing feature, record the new revision before writing code. A bootstrap spec without implementation may omit plan sections until the first product change.
2. Backend involved → run the `new-endpoint` skill steps 2–3 (contract first, regenerate).
3. Keep the approved `## Plan` with the spec. Apply `new-migration` at the agreed step. Follow `execute-plan` for per-step commits and checks.

## 3. Test first
Follow the `tdd` skill: each acceptance criterion in the spec becomes at least one test; watch it fail when the criterion adds or changes behaviour. With a plan, write and commit the tests one step at a time as `execute-plan` describes, not all at once, so every step can end green.
1. Domain rules → unit tests in `features/<feature>/domain/<feature>.test.ts` (frontend) or `domain/*.test.ts` (backend).
2. Endpoints → integration tests: success, validation error, unauthenticated, unauthorized/other tenant, not found, conflict.
3. Run them and confirm that the tests for added or changed behaviour fail for the expected reason; a test for behaviour the change keeps may already pass. Commit: `test(<feature>): ...`.

## 4. Implement (frontend layout)
Make one failing test pass at a time with the smallest change, then refactor while green (`tdd` steps 4–6).
```
features/<feature>/
  domain/<feature>.ts          pure rules (no React/API/browser)
  hooks/use<Feature>Page.ts    data via generated hooks, URL state, derived values, actions
  components/*.tsx             props in, markup out
  <Feature>Page.tsx            compose only (~80 lines)
```
Backend: `routes/` thin → `services/` use case → `domain/` rules → `repositories/` data.
Respect: complexity ≤ 15, JSDoc on exported functions, verb-first names, boolean prefixes, semantic design tokens only.
UI: compose the components of `shared/ui` (and `docs/design-system` when present); no raw controls, literal or palette colours, or arbitrary Tailwind values in features (UI-3). A missing component goes to `shared/ui` first, with its test. Duplicate functions are extracted and reused (CPX-8).

## 5. Return to the caller
Report step evidence to `execute-plan`. Handle failures with `debug-systematically`. The final `deliver-change` stage coordinates `review-change`, `update-docs` and `verify-done` once for the complete change.
