# 0017 — Review alone or in a team

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
GIT-1 required a human approval on every pull request. GitHub does not let authors approve their own pull requests, so a developer working alone had to ignore the rule or switch the protection off. Keel also described the protection of `main` in the guide without checking that it exists.

## Options
1. Keep one rule for everybody. Solo developers bypass it from the first day.
2. Drop the approval for everybody. Teams lose the second pair of eyes.
3. Let the project say who decides, and derive the GitHub rules from the answer.

## Decision
Option 3. `workflow.review` is `solo` (default) or `team`. A person reads and merges every pull request in both modes. Only `team` requires the approval of someone else, with code owners and a new approval after each commit.

`keel protect` compares the rules active on GitHub with the mode and prints the difference. It writes one ruleset, through the GitHub CLI of the person who runs it, only with `--yes`. `keel status --remote` repeats the comparison. Like every gate setting, the mode is read from the target branch (ADR-0012), so a pull request cannot lower it for itself.

There is no third mode for a solo developer whose agent has its own GitHub account: `team` already gives the right rules, because the developer approves pull requests opened by another identity.

## Consequences
- A solo developer goes from pull request to merge without bypassing any rule.
- In `solo` mode GitHub cannot tell the developer from an agent that uses the same login. The ban on merging stays an instruction there.
- On the free plan GitHub protects branches in public repositories only. The command says so and changes nothing.
- The command reads rulesets, not classic branch protection rules. It reports when a classic rule exists.
- Required statuses are matched by name, whoever reports them. The limit described in ADR-0016 remains.
- The specs check reports plan revisions added after the first code commit as warnings, so the reviewer sees what changed since the approval. Git cannot prove what the user approved in chat.

## Rules affected
GIT-1 is reworded. No exception.
