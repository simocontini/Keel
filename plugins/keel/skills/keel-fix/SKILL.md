---
name: keel-fix
description: Diagnose a bug, agree on the fix, add a failing regression test and deliver the verified result. Use when the user runs /keel-fix.
argument-hint: "[problem]"
disable-model-invocation: true
---

# /keel-fix

Respond in the user's language. Follow the `guided-change` skill for the bug below. Use `debug-systematically` for root cause, with read-only diagnosis during planning. After approval, include the failing regression test and a repeat of the original scenario in the verified handoff.

User input: $ARGUMENTS
