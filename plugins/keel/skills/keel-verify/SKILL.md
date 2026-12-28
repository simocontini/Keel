---
name: keel-verify
description: Check the current revision and report automated results and observed runtime evidence. Use when the user runs /keel-verify.
argument-hint: "[scope]"
disable-model-invocation: true
---

# /keel-verify

Respond in the user's language. Follow the `verify-done` skill for the current committed revision and `verify-change` for runtime checks. Report failures, missing prerequisites and unrun scenarios without making fixes. No edits to tracked files, commits, pushes, PRs or deployments. If the tree is dirty, report that final verification is blocked.

User input: $ARGUMENTS
