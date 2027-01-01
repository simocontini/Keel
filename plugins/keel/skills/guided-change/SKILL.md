---
name: guided-change
description: Guide a change request from reading the project to an approved plan, then through implementation and delivery. Use whenever a user asks to change an existing Keel project, including a feature, fix, refactor or configuration change, even without a slash command. Not for a small, low-risk change in one area (use small-change), nor for a new product (use bootstrap-mvp).
---

# Guide a change

Answer in the user's language and plain words, and say which stage you are in. Questions, explanations, reviews and "just plan" requests stay read-only. Respect a narrower request such as "don't push".

## 1. Read, without writing
1. Read `AGENTS.md`, the profile, the branch and its status, and the specs, ADRs, code and tests that the request touches. Finish a pending setup or adoption first. Leave unrelated edits alone.
2. Read the policy with `pnpm exec keel workflow` (npm and Yarn projects use their own runner). Stop on an invalid configuration, or on one that an unmerged change relaxes. Never change the policy to go on. No mode allows new dependencies, wider permissions, destructive operations or a production release without a person.

## 2. Choose the depth
Use classes S, M and L from `.framework/methodology/workflow.en.md`. In doubt take the higher one.

- **S**: switch to `small-change` and stop here.
- **M**: look at similar code. For a bug, collect evidence with `debug-systematically` sections 1–3 through read-only observation; reproductions that write wait for approval. Keep facts and hypotheses apart.
- **L**, or work over several sessions or pull requests: also read [large work](references/large-work.md).

## 3. Propose
Draft the criteria with `write-spec` and the plan with `plan-work`, in chat only. Prefer the host's read-only planning mode (EnterPlanMode in Claude Code). Until the user approves, create no branch, edit no file (the spec included), install, generate or commit nothing.

When something that changes the result is missing, ask for it and add what you would do: "If it were my choice: … Say yes and I start." One yes then covers both.

## 4. Wait for the answer
- `"plan": "ask"`: ask for approval, corrections or cancellation and **stop**. The first request, silence, a file, an issue comment or an earlier approval is not consent to this plan. A correction gives a revised proposal. If the host already collected approval of this exact plan, do not ask twice.
- `"plan": "auto"`: go on only within a clear scope, with every separate approval in place. An explicit request to wait wins.
- Only a plan was asked: stop at the proposal in every mode.

A clear "yes" starts `execute-plan`, then `deliver-change`, with no further command. If the scope, risk, target or starting point changes materially, explain the difference and ask again. If the work is blocked or cancelled, say exactly where it stopped.
