---
name: execute-plan
description: Implement an approved Keel plan in small test-first steps and resume it safely between sessions. Use after guided-change obtained approval, or when the user explicitly asks to build a specific existing plan. Not for making or changing the plan (use guided-change), nor for the pull request (use deliver-change).
---

# Execute the agreed plan

## 1. Check the starting point
- An explicit request to build an identified, unchanged plan is its approval. Ticks, files or a request with no identifiable plan are not. Without approval, show the plan and wait; without a plan, return to `guided-change`. ADRs, dependencies, permissions and external actions keep their own approvals in every mode.
- Compare branch, base, HEAD and existing changes with the plan. Ask again on a material difference. Keep unrelated work and stop on conflicting edits.
- Create a topic branch (`feat/`, `fix/`, …) from the verified target, or from local main when `origin/main` is not available. Never commit on the target branch.
- When you resume, when the plan has to change, or when the feature already has an earlier plan, read [resume and revise](references/resume-and-revise.md).

## 2. Prepare
1. When `phase` is `ask`, get consent before preparation, each implementation phase and hand-over, and say what it will change. An approval already given for a phase counts once.
2. For class L, record the reviewed decision with `write-adr` and get a person's design sign-off before any code.
3. Save the approved criteria, tasks and proofs in the feature spec (`write-spec` section 4), word for word: do not fill in a summary on your own. Commit it before the first feature code change (DOC-3). Without a feature, give the reason in the PR.
4. Update the OpenAPI contract and regenerate before code. Run approved migrations with `new-migration` on a disposable database, never on a shared one.

## 3. Work one task at a time
1. For a bug, confirm the cause with `debug-systematically` sections 1–3. If the diagnosis changes the approach, revise the plan.
2. Follow `tdd`, and `new-feature` for the layers. Commit the failing tests of this task first. A text-only edit needs no invented test.
3. Write the smallest passing change and run the working-tree checks of `verify-done`.
4. Tick the task in the spec and commit it with the code. With `tests.requireResults` the test report states the result: add an Evidence line only for something seen in the running app, with the status `observed`. Without it write one line per proof, such as `- P1 | R1 | pass | Two selections remained after undo.` Leave failed, blocked and unrun proofs open.
5. On long work report the finished tasks, the next one and the exit checks of the phase.

**Decide small things without stopping.** Settle a detail that the plan leaves open and that does not change scope, criteria or risks. Record it under "Chosen by the agent" in the spec, with the reason and what it costs if it is wrong, and repeat it at hand-over.

**Stop** for an irreversible or destructive action, a security question, an effect outside this branch, a change to the agreement, a requested pause, or a check that still fails after repeated diagnosis. Find the cause of any other failure and fix it within scope. Never weaken a gate. When you stop, report the finished tasks, the open questions, the next step and HEAD.

After the last task return for one pass of `deliver-change`. This skill does not push, open a PR, merge or deploy.
