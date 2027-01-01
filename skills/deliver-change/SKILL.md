---
name: deliver-change
description: Review and verify an implemented change, prepare one draft pull request or a local handoff and wait for human review. Use after execution or to finish an existing approved change.
---

# Deliver a verified change

## 1. Review the intended diff

Read AGENTS.md, the approved scope and `keel workflow` from the root. Reconcile the branch and exact PR target with the user’s request. For assisted work ask before the handoff phase. A request to finish does not approve unrelated edits. Stop if the target is wrong, there is nothing to deliver, or approval for the work is missing. Never commit on the target branch. Commit only files belonging to this work.

Run `review-change` on the diff including security review where required. Its last step corrects in-scope findings with tests, runs `update-docs`, commits and repeats review on changed files. For an explicit review-only request use only the read-only path of `review-change`.

## 2. Verify and recover

Run `verify-done` on a clean commit, using `pnpm exec keel workflow ready --base <base>` for its automated sections 1–2. Check script contents before running them. Use the installed local CLI in npm or Yarn projects. Map each applicable criterion to a passing test in section 3. Run `verify-change` for runtime evidence and the UI walkthrough. A green local command alone cannot prove user-visible behaviour.

On failure use `debug-systematically`, add a failing regression test for defects, fix within scope and restart review and verification on the new commit. Stop on blockers, repeated failure, unresolved risks or missing required evidence. Never publish an unverified result. Report what failed and how to resume.

## 3. Share once

1. Match the evidence to the current revision. Show the plan and revision, completed tasks and dependencies, changed paths, each criterion and its proof, actual result and outstanding decisions. Stop if anything is unplanned, open, stale or unverified. Confirm the user's actual consent where required. Present the exact SHA, result, tests, observed scenarios, screenshots or preview when applicable, remaining risks and outstanding approvals. Check the tree, base and HEAD again before sharing. Repeat checks after any change.
2. Respect local-only instructions. Without a configured remote or authorized access, hand over the local branch, commit and evidence. Do not provision a remote or merge locally.
3. If `pullRequest` is `ask`, obtain consent before pushing and opening or updating a PR. If a push would start a staging pipeline requiring permission, get it first. Never trigger an unauthorized deployment, even indirectly.
4. Push only the verified topic branch when authorized. Look up an existing PR for this exact branch and target first. Update its evidence without overwriting human notes. Otherwise create one **draft** PR with the repository checklist, class, approval scope, checks and runtime evidence. Never force-push or mark a draft ready. If access fails, report what succeeded and the missing permission.
5. Check the remote head matches the verified SHA. Inspect required CI and any authorized staging result for that exact SHA. When staging is `off`, do not request it. With `pipeline`, observe the existing approved PR preview. With `ask`, confirm before its trigger. Never run a manual deploy. If CI fails, return to section 2 and update the same PR. Report pending, missing and failed checks honestly. Reassess after a new commit.

## 4. Human decision

Return the PR or local reference, exact revision, evidence, preview status and a clear request for human review. Fill in "Check before merging" in the PR and repeat those four points in the answer. Say who decides from `review` in `keel workflow`: with `solo` the user reads and merges, with `team` another person approves first. Stop. Only a person approves and merges. Production requires a separate human release decision and the protected pipeline, even in autonomous mode. Plan approval never authorizes release.
