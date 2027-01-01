# 0023 — Each rule once, rare cases on demand

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
A complete feature made an agent read eleven skills, about 7,100 words. The same rules came back in several of them: how to find the base branch in three, what a complete plan contains in three, the order of review, docs and checks in four. Repetition costs context that a large project needs for its own code, and two copies can disagree. Tests protected single sentences, so a rewrite either kept the text or lost rules unnoticed.

Superpowers keeps rare cases in `references/` files that the agent opens when a step sends it there.

## Options
1. Remove general guidance that recent models may not need. Nobody has measured what that does to complex projects.
2. Keep every rule, state it once, and move rare cases out of the main path.
3. Leave the texts as they are.

## Decision
Option 2. Each rule has one owner among the skills. The others point to it. Large work, resuming and revising a plan, staging and other package managers moved to `references/`.

`test/obligations.test.mjs` lists the obligations with their owner. It fails when one disappears, when a second file repeats it, or when the full path grows beyond 4,900 words.

Persuasive passages, such as lists of excuses and red flags, were removed where a gate checks the same thing.

Four habits come from Superpowers (MIT): a text that is completely specified needs no approval first, a missing question comes with a proposal, work that outgrows the short path stops at once, and small details are settled and recorded instead of interrupting.

## Consequences
- The plan set a goal of 4,000 words. Going from 4,800 to 4,000 would mean removing guidance, which waits for a trial on a complex project.
- A skill used alone sends the reader to another one for a shared definition, such as the base branch.
- The list of obligations matches sentences. Rewording one means changing the test, which is the moment to ask whether the rule is still there.
- `AGENTS.md` is owned by the project, so existing products keep their longer version until someone updates it.

## Rules affected
None. Wording only.
