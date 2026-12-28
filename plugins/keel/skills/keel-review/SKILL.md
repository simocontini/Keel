---
name: keel-review
description: Review the current diff against its spec, security rules and test coverage without editing. Use when the user runs /keel-review.
argument-hint: "[scope]"
disable-model-invocation: true
---

# /keel-review

Respond in the user's language. Follow the `review-change` skill in **review-only** mode. Include uncommitted changes in the requested scope. Report findings with file, line, impact and suggested remedy. No fixes, commits, PR or deployment.

User input: $ARGUMENTS
