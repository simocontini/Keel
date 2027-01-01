---
name: plan-work
description: Write the complete read-only plan of a change, with scope, risks, rollback, ordered tasks and a proof for each criterion, and show it for approval. Use before implementing a feature or a larger fix, or when asked only for a plan. Not for a small change (use small-change), nor for choosing between designs (use architecture-design).
---

# Plan the work

Adapted from Superpowers and Replit (MIT, see NOTICE.md). Everything here is read-only: no files, branches, tests or generated code.

## 1. Prepare
Start from the spec or the draft of `write-spec`. Check the real package scripts and test runner. Answer factual questions from the repository. Ask only about choices that change behaviour, safety or scope, with a recommended answer.

## 2. Write the agreement
1. **Frame**: working branch and HEAD, target and delivery (local or draft PR), visible result, exclusions, permission changes and who decides. Name the layers, the code to reuse, and the effects on API, schema, dependencies, UI and deployment, including "none".
2. **Criteria**: number them, with limits and failures. Keep existing numbers.
3. **Tasks**: in order of dependencies: contract and codegen, migration, domain, service, repository, routes, UI, docs. Give exact paths, including tests, generated files, docs, renames and deletions. For an endpoint include the cases of `new-endpoint` section 4. Each task can be checked on its own.
4. **Proofs**: for each, the test file, the exact literal title (planned for a new test), the command and the expected result. For something a person uses, add the entry point, the actions and what they see. Reuse an existing test only if it really shows the behaviour. End with the final project checks.
5. **Check**: every criterion has a task and a proof, and the plan covers the whole request and nothing else. A plan much longer than the work it describes is too long: give decisions, not code.

## 3. Format
Use this structure, in the user's language, with the labels as written. One item per line, commas in lists, a vertical bar between fields, repository paths without wildcards. A dash means no prerequisite. Leave checkboxes open and results empty. The plan's own path is implicit. This format wins over an older project template.

```markdown
## Acceptance criteria
1. The counter starts at zero.

## Plan
Scope: Show the initial count on the home page. No persistence.
Risks: A stale value could survive a remount.
Rollback: Restore the static page.
- [ ] T1 | 1 | - | src/features/home/home.test.tsx, src/features/home/home.tsx | Display and test the initial count.
- [ ] T2 | 1 | T1 | CHANGELOG.md | Record the behaviour.

## Proof
- P1 | 1 | src/features/home/home.test.tsx | starts at zero | pnpm test | Opening / shows zero selected.

## Revisions
- R1 | Initial counter on the home page.

## Evidence
```

A task has ID, criteria, earlier tasks, files and action. A proof has ID, criteria, test file, title, command and expected outcome; the title belongs to a plain `it` or `test`. A new agreement takes the next R number and keeps the earlier reasons.

After approval the plan lives in the `## Plan` section of `docs/features/<feature>.md`, never write it in a separate file.

## 4. Show it and stop
Show the complete plan before asking for approval, and again after every correction. A summary alone is insufficient, and so is detail added silently to an approved outline. Publish nothing to a tracker unless asked. Return it to `guided-change`, or wait for the user when you were called alone. Only `execute-plan` saves it. A revision entry never proves consent.
