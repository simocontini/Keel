---
name: deliver-change
description: Review and verify an implemented change, then prepare one draft pull request or a local hand-over and wait for a person. Use after execute-plan, or to finish an existing approved change. Not for writing the code (use execute-plan), nor for publishing a release.
---

# Deliver a verified change

## 1. Review
Check the approved scope, `keel workflow`, the branch and the exact target. Stop if the target is wrong, approval is missing or there is nothing to deliver. When `phase` is `ask`, ask before this phase. Commit only files of this work, never on the target branch.

Run `review-change`: it also covers security, fixes findings and runs `update-docs`. A request for a review only ends there.

## 2. Verify
On a clean commit run `verify-done`, then `verify-change` for what a person can see or call: a green command alone does not prove it. On failure use `debug-systematically`, add a regression test for a defect, fix it within scope and start again from section 1. Stop on a blocker, repeated failure, an open risk or missing evidence, and say what failed and how to resume. Never publish an unverified result.

## 3. Share once
1. Compare the evidence with the current revision: tasks, paths, criteria, proofs and results. Stop if anything is unplanned, open or out of date. Check tree, base and HEAD again.
2. Respect a local-only request. Without a remote or access, hand over the local branch, commit and evidence. Do not create a remote or merge locally.
3. When `pullRequest` is `ask`, get consent before pushing or opening a PR.
4. Push only the verified topic branch. Update the PR of this branch and target if there is one, keeping people's notes. Otherwise open one **draft** PR with the repository's template. Never force-push or mark it ready. If access fails, say what succeeded and which permission is missing.
5. Check that the remote head is the verified commit and read its CI. If CI fails, return to section 2 and update the same PR. Report pending and missing checks as such.

When `staging` is not `off`, read [staging](references/staging.md) before you push.

## 4. Hand over
Give the PR or the local reference, the exact commit, the plan revision and its criteria with their evidence, what was seen in the running app, decisions you took, open risks and pending approvals. Fill in "Check before merging" in the PR and repeat those four points in the answer. From `review` in `keel workflow` say who decides: with `solo` the user reads and merges, with `team` another person approves first.

Then stop. Only a person approves and merges. Production needs a separate human decision and the protected pipeline in every mode: approval of a plan never authorizes a release.
