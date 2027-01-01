# 0021 — Mutation testing observes changed calculations

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
A test can run a line, satisfy the coverage threshold and check nothing. `keel/test-assertions` rejects the plain cases, but not an assertion on the wrong thing or a missing boundary. Mutation testing alters the code and looks for a test that fails.

## Options
1. Add it to `keel-check all` with a threshold. The checks would start running project code, and nobody knows yet which threshold is useful.
2. Install it in every new product. That adds over a hundred packages to projects that may have no calculations.
3. Offer an optional command and workflow, limited to changed lines, that only reports.

## Decision
Option 3. `keel mutation` runs Stryker on the changed lines of `domain/`, `services/` and the `.ts` files of `features/`, one workspace at a time, with a limit of 10 minutes. The blueprint `mutation-testing` adds the workflow and the dependencies. Results are warnings on the changed lines.

Stryker is a dependency of the product, not of Keel.

## Consequences
- On a demo product two small functions took about 6 seconds. Real pull requests have not been measured.
- An alteration can leave the behaviour the same, so some warnings have no fix. This is why there is no threshold.
- A test that expects the wrong value notices the alterations and hides the mistake.
- Only Vitest is supported.
- A later ADR decides whether to block, after measuring time and useless warnings on real projects.

## Rules affected
None.
