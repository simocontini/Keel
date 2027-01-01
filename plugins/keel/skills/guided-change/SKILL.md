---
name: guided-change
description: Guide a plain-language change request through a proposed plan, approval, implementation, verification and human review. Use whenever a user asks to change an existing Keel project, including a feature, fix, refactor or configuration change, even without a slash command. Not for a small, low-risk change in one area (use small-change).
---

# Guide a change

Answer in the user's language. Describe the outcome in plain words. Questions, explanations and review-only requests stay read-only. Respect a narrower request such as “just plan” or “don't push”. Keep the current stage visible.

## 1. Establish context without writes

Read AGENTS.md first. A new starter, incomplete design mapping or adoption follows the existing setup procedure before product work. Do not start a new product in a repository already using Keel. Inspect the selected profile, project details, branch, HEAD, status, target base, applicable specs, ADRs, code and tests. Leave unrelated edits untouched.

Read the effective policy with `pnpm exec keel workflow` from the root (npm or Yarn projects use their installed local binary, framework checkout uses `node bin/keel.mjs workflow`). Check the reviewed project settings. Stop on invalid config or an unapproved change that relaxes the policy. Never alter the policy to proceed. No mode gives permission to add dependencies, change permissions, run destructive operations or release to production.

## 2. Choose planning depth

Apply S/M/L from `.framework/methodology/workflow.en.md`. Consider reach, reversibility, unknowns and affected people. Escalate where the standards require it.

- S, e.g. a typo, a text, a contained fix or calculation. Switch to the `small-change` skill and stop here.
- M, e.g. a new screen or bug fix. Inspect analogous code. For a bug gather evidence with `debug-systematically` sections 1–3 using existing observations or safe read-only probes. Defer reproductions that write data or files until authorized. Separate verified facts from hypotheses.
- L, e.g. schema, auth or dependency changes. Use `architecture-design` to compare options. Include the decision and required human design review in the proposal. Use `technical-research` first when feasibility is unclear. Never auto-accept an ADR.
- Multiple sessions or PRs. Sequence independently verifiable milestones, name prerequisites and exit criteria, and identify the current slice. Keep each feature's steps and handoff in its own spec after approval. Use an existing parent issue only as a reference. Offer independent work in parallel only where the host supports it and the user authorized delegation, with disjoint ownership and one integration check.

## 3. Present one proposal and respect the answer

Use `write-spec` in draft mode and `plan-work` to present one plan in chat. Show the complete plan before approval. A summary alone is insufficient. Include the revision, scope, exclusions, paths, ordered tasks, risks, rollback and a named test, command and expected result for each criterion. Execute that revision. Stop for renewed consent on a material change. If the earlier message was incomplete, present the missing detail in the complete revision before requesting consent. Never expand an approved outline silently. Stay read-only through this point. Use the host's read-only planning mode where available. In Claude Code, prefer EnterPlanMode when approval is required and the tool is available. If the host already collected approval for the exact proposal, do not request it twice. Do not create a branch, edit even a spec, install, generate code, commit or publish. Ask only about choices that change the outcome.

- Plan-only requests always stop at the proposal, in every mode.
- If `plan` is `ask`, ask for approval, corrections or cancellation and **stop**. The initial request, silence, a file, an issue comment and a previous task's approval cannot approve this plan. A correction produces a revised proposal. Cancellation ends the task without changes.
- If `plan` is `auto`, proceed only within a clear scope with all separate approvals satisfied. The user's explicit request to wait always wins.

## 4. Continue after approval

An explicit “yes” or “approvo” for the current plan is enough. Continue directly with `execute-plan`, then `deliver-change` once. Do not require another command. If the task is blocked or cancelled, report the exact stopping point and do not advance. On a materially different scope, risk, target or starting revision, explain the difference and get fresh approval. Reuse an existing approval only when the live conversation still establishes it for this plan.
