# 0022 — A short path, derived from the diff

**Status** Proposed · 2027-01-01

## Context
In the first runs of the [benchmark](../../bench/README.md), small tasks cost much more with Keel than without it, for the same result. A calculation of twenty lines needed a spec, a plan with tasks and proofs, a revision history and several skills. Class S existed in the workflow, but the checks did not know it.

Superpowers 7.1 lets an agent show a change that fits in a message and make it after a yes, without a design document. Replit Agent Skills choose the planning depth from scope, reversibility, uncertainty and people involved. In both the agent decides alone.

## Options
1. Trust the class written in the pull request. An agent in a hurry would call everything small.
2. Measure size only. Three lines can remove a permission check.
3. Derive the class from the diff: what changed, where, how much, and signs of risk.

## Decision
Option 3. `comments` compares the syntax tokens before and after. `text` allows only text that people read. `small` needs up to 3 source files and 80 lines in one area, a changed test, and no sensitive path or word. Everything else keeps the full path. A wrong guess must fall on that side: the word list stops harmless code too, such as a variable called `role`.

The short path removes the spec and the plan. Test first, coverage, lint, complexity, documentation and human review stay. The settings come from the target branch (ADR-0012).

The skill `small-change` is complete in itself, so the agent reads one short page instead of several.

## Consequences
- Several small pull requests can build a feature nobody described. A feature without a spec needs one when it grows beyond three times the line limit.
- Words in other languages or unusual names can hide a sensitive change. Projects add their own in `shortPath.sensitiveWords`.
- A changed test can be empty of meaning. `keel/test-assertions` and coverage still apply; the reviewer compares expected values.
- An agreed plan is never touched on the short path: changing its document needs a new revision.
- The goal is a cost of at most 1.5 times the work without Keel on the small benchmark tasks. It has not been measured yet.

## Rules affected
DOC-3 is reworded. No exception.
