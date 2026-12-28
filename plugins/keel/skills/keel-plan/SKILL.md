---
name: keel-plan
description: Analyze a request and present a read-only proposal with risks, steps and checks. Use when the user runs /keel-plan.
argument-hint: "[change]"
disable-model-invocation: true
---

# /keel-plan

Respond in the user's language. Follow the `guided-change` skill in **plan-only** mode through the proposal. Stop without creating a branch, editing files or executing tests, even in autonomous mode. The user can later approve the plan and ask to build it.

User input: $ARGUMENTS
