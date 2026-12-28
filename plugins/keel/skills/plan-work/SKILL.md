---
name: plan-work
description: Draft a read-only proposal with risks, ordered steps and tests linked to acceptance criteria. Use before implementing a change or when asked to plan only. Finish with the proposal and wait for the caller.
---

# Plan the work

Follow `.framework/methodology/workflow.en.md`. Adapted from Superpowers and Replit (MIT, see NOTICE.md).

## 1. Gather evidence

Inspect the request and repository in read-only mode. Start with the existing spec or a draft from `write-spec`. Look up answers in code, tests, schema and recent changes before asking. State confirmed facts, assumptions, remaining decisions, goal and exclusions. Ask only questions that affect scope, safety or design.

## 2. Map changes

Record the current branch and HEAD. List affected files by layer, reuse candidates and any changes to data, API, permissions, dependencies and UI. Explain risks, rollback and necessary approvals. A feature's eventual home is the `## Plan` section of `docs/features/<feature>.md`, never write it in a separate file. Present the draft in chat only.

## 3. Pair each requirement with proof

1. Give each observable criterion a stable number. For each, name the test, executable check and expected outcome. For interactive changes include real entry points and failure scenarios.
2. Propose small steps in dependency order. Cover contract and codegen first where applicable, then migration, domain, service, repository, routes, UI and docs. Each step names the criteria, affected paths and proof. Include every applicable case from `new-endpoint` section 4 in that endpoint's step.
3. For long work, group steps into phases. State what must be true before each phase, how to verify it and what remains for the next session. Split independent features into independent specs.
4. Identify the final checks, delivery target, draft PR or local result, and any authorized preview pipeline. For a trivial change, compress this into one sentence.

## 4. Stop

Show the proposal, including its scope and intended evidence, and return to the caller. No writes, branches, tests, code generation, implementation or PR. When invoked on its own, wait for the user. Only the execution stage (`execute-plan`) may persist the agreed plan and start development.
