---
name: plan-work
description: Show a complete read-only plan with a revision, scope, risks, rollback, ordered tasks and observable proof. Use before implementation or for planning alone. Return to the caller at the approval checkpoint.
---

# Plan the work

Follow `.framework/methodology/workflow.en.md`. Adapted from Superpowers and Replit (MIT, see NOTICE.md).

## 1. Understand the request

Start from the existing spec or a draft from `write-spec`. Read the request, instructions, policy, existing spec, branch, HEAD, base, diff and nearby code and tests. Check the actual package scripts and runner. State the goal, users, exclusions, constraints and assumptions. Resolve factual questions from the repository. Ask about only the remaining choices that affect behaviour, safety or scope, with a recommended default where useful.

## 2. Choose depth and prepare the agreement

Consider reach, reversibility, uncertainty and stakeholders. A small editorial change can fit on one line if it names the exact change, path, check, expected result and undo action. For a feature or fix use the full structure below even for one task. Add design review for structural work. For a longer initiative show the whole roadmap, prerequisites, entry and exit checks for each phase, current slice and resumption point. Separate independent PRs. State which slice approval would cover.

Show the complete plan before asking for approval. Use the user's language for the content. Show readable tables in chat or the literal specimen below. Include all fields, IDs and paths. A summary alone is insufficient. The eventual home of a feature plan is the `## Plan` section of `docs/features/<feature>.md`, never write it in a separate file. Present the draft in chat only.

1. State the working branch, HEAD, intended target and planned delivery (local or draft PR). Explain the user-visible result, invariants, exclusions, permission changes and who must decide. Name the affected layers, reuse candidates, API, schema, dependencies, UI and any deployment risks, including when inapplicable.
2. Number observable criteria individually, including boundary and failure cases. Keep existing numbers stable. Include one or more task IDs and proof IDs per criterion. Reuse an existing test only when it actually demonstrates the behaviour.
3. Order tasks by dependencies. Cover contract and codegen first where applicable, then migration, domain, service, repository, routes, UI and docs. Include every applicable case from `new-endpoint` section 4. Name exact paths, including tests, generated files, docs, renames and deletions. The plan's own path is implicit. Each task must be independently checkable. Keep any tracker work local to this proposal unless the user separately requests publication.
4. For every proof give the tracked test path, exact literal test title (planned for new tests), runnable command, expected result and, for interactive work, the real entry point, actions and visible outcomes. Include final project checks, rollout, rollback and necessary approvals.
5. Check every criterion has both a task and proof. Reconcile all tasks, dependencies, files and checks with the request. Show the complete revised proposal after corrections. Leave all new checkboxes open and results empty.

## 3. Format for the single feature document

This example illustrates the fields. Replace the example with the actual proposal. Keep one item per line. Use commas for lists and a single vertical bar between fields. Keep the labels as written. Use exact repository-relative paths and no wildcards. A dash in the dependency field means no prerequisite.

```markdown
## Acceptance criteria
1. The counter starts at zero.

## Plan
Scope: Show the initial count on the home page. No persistence.
Risks: A stale value could survive a remount.
Rollback: Restore the static page.
- [ ] T1 | 1 | - | src/features/home/home.test.tsx, src/features/home/home.tsx | Display and test the initial count.
- [ ] T2 | 1 | T1 | CHANGELOG.md | Verify the page and record the behaviour.

## Proof
- P1 | 1 | src/features/home/home.test.tsx | starts at zero | pnpm test | Opening / shows zero selected.

## Revisions
- R1 | Initial counter on the home page.

## Evidence
```

A task row lists ID, criteria, earlier task IDs, files and action. A proof row lists ID, criteria, test file, title, command and expected outcome. Use a static `it` or `test` title in a JS/TS test or spec file. The result of each proof comes from the test report when `tests.requireResults` is true in `.framework/config.json`. Then Evidence holds only what a person or agent saw at runtime, e.g. `- P1 | R1 | observed | Opening / showed zero in Chromium.` Without reports write one row per proof, e.g. `- P1 | R1 | pass | Opening / showed zero and the named test passed.` Preserve earlier revision reasons. Use the next R number for a new agreement. Never claim that a revision entry proves consent.

## 4. Stop

Return the proposal to `guided-change`. When invoked on its own wait for the user. No writes, branches, tests, code generation, implementation or PR. Only `execute-plan` persists the agreement after the checkpoint.
