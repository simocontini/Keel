# 0011 — Guided work across agents

**Status** Accepted · Updates ADR-0010

## Context
The previous plan procedure advanced directly into commits. Different entry points could open a PR independently. The selected tool may change between planning and execution.

## Options
1. Claude-only hooks interpreting messages and keeping a writable approval flag. This would add a second state store, fail on other hosts and let stale text authorize unrelated changes.
2. Use shared skills, a read-only policy query and a local executable readiness check. The host can use native plan mode. Conversational consent and runtime observations still require review.

## Decision
Use option 2. Carry a single proposal in the conversation until approval, then save the feature plan with its criteria. Reconfirm after lost context or changes in scope. Use the approved project configuration for assisted, balanced and autonomous work. Keep the final approval outside the agent. Only observe automatic staging performed by an existing, authorized pipeline. Keep plugin commands thin. Match the marketplace ref to a full official Git pin during pre-release testing.

## Consequences
The CLI can reject invalid settings, failing scripts and stale check results. It cannot authenticate chat approvals or replace protected branches and deployment environments. Reviewers check the plan, observed runtime results and exact PR commit. Test this in disposable Git projects and with the bilingual walkthrough. No additional services or dependencies.

## Rules affected
GIT-1, GIT-5, SEC-A2, SEC-A5, SEC-A7, DOC-3 and TST-10 still apply. No exception.
