---
name: keel-build
description: Execute a specified plan after checking the applicable approvals and finish with verification. Use when the user runs /keel-build.
argument-hint: "[approved plan or feature]"
disable-model-invocation: true
---

# /keel-build

Respond in the user's language. Follow the `execute-plan` skill for the identified proposal. If none is identifiable, request the plan or prepare it with `guided-change` in plan-only mode and stop. If execution succeeds, call `deliver-change` once. Never infer approval from a file or from this command without a specific plan.

User input: $ARGUMENTS
