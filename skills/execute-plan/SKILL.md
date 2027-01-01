---
name: execute-plan
description: Implement an agreed Keel plan in small test-first steps and resume safely between sessions. Use after guided-change clears the approval checkpoint or when the user explicitly asks to build a specific existing plan.
---

# Execute the agreed plan

## 1. Check authorization and starting point

Read AGENTS.md, the effective `keel workflow` policy and the proposal from `plan-work`. An explicit build request for an identified, unchanged plan counts as approval of that plan. A bare command with no identifiable proposal does not. When approval is required and missing, or the approved context was lost, show the proposal and wait. Never infer consent from checked boxes or files. If no proposal exists, return to `guided-change` for planning. Even in autonomous mode keep ADR, dependency, permission and external action approvals.

Compare branch, base, HEAD, known changes and scope with the proposal. Reconfirm material drift. Preserve unrelated work and stop on conflicting edits. On a fresh task create a short `feat/`, `fix/` or appropriate topic branch from the verified target. Use local main if origin/main is unavailable in a local project. Never commit on the target branch. When resuming, inspect the existing branch, spec, ADR, diff and commits. Resume at the first unverified step after reconciling completed commits, without duplicating tests or code.

## 2. Record and prepare

- When `phase` is `ask`, get consent before each phase, including preparation, each implementation phase and handoff. State what the next phase will change. Count an explicit approval already given for that phase once.
- For class L, record options and the reviewed decision with `write-adr` and obtain human design sign-off before implementation.
- For a feature, follow `new-feature` section 2 and `write-spec` section 4. Save the agreed scope, numbered criteria, proof and steps in the single feature spec. Commit the spec before or with the first code change (DOC-3). For a non-feature, record the reason in the PR and follow the applicable task class.
- Compare the complete approved proposal to the single feature document before writing tests. Preserve the wording, numbers, planned paths, dependencies and expected outcomes. Do not silently fill in a summary. For each new change to an existing plan append the next R number with its reason and clear the previous evidence. Preserve revision history and criteria still in scope. Commit the plan before the first feature code change.
- On resumption compare the conversation, revision, Git diff, task dependencies and recorded results. Start at the first unverified task with satisfied prerequisites. Re-run checks if evidence is stale. Never infer approval from a file.
- If scope, requirements, proofs, risks, paths or prerequisites change, pause before doing that work. Show the diff, impact and complete proposed new revision. Get explicit user consent even in autonomous mode. Append the reason in Revisions, reset affected tasks and reverify all proofs for the new revision. Ticks and observed results alone need no new revision.
- Update the OpenAPI contract and regenerate before code when required. For each approved migration follow `new-migration` on a disposable database. Do not run shared migrations.

## 3. Work one step at a time

1. For a bug, reproduce and confirm the root cause with `debug-systematically` sections 1–3. Revisit the proposal if the diagnosis changes the agreed approach. Apply its regression-test and fix instructions through the following steps once.
2. Apply `new-feature` sections 3–4 as relevant. With `tdd`, commit this step's tests first. Observe failures for changed behaviour, including applicable endpoint cases. If that commit already exists, rerun it and confirm the failure. Existing preserved behaviour can already pass.
3. Implement the smallest passing change. Run the step-level checks in `verify-done`. After checking the task, record the tick in the same spec with the code. With `tests.requireResults` the test report states each proof outcome: add an Evidence line only for a runtime observation, with the status `observed`. Without it use one line per proof, for example `- P1 | R1 | pass | Two selections remained after undo.` Keep missing, failed, blocked or unrun proofs incomplete. On long work state the phase exit checks, completed work, remaining tasks and next eligible ID. Repeat for the next step. For a text-only edit run the relevant checks without inventing code tests.
4. When a check fails, find the cause, fix it within scope and recheck. Never weaken a gate. Stop on a blocker, repeated failed diagnosis, new risk or a requested pause. At handoff report completed steps, open questions, next step and HEAD. A checkpoint does not grant future approval.

After the final step return to the caller for one `deliver-change` pass. No push, PR, merge or deployment in this skill.
