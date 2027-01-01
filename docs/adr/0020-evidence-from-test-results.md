# 0020 — Evidence comes from the test results

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
The Evidence section of a plan was written by hand. `keel-check specs` verified that the named test existed, not that it ran. An agent could write "pass, returned 900" for a test that failed, was skipped or never started.

## Options
1. Run the named tests from the check. It would execute commands chosen by the branch and repeat work the CI has just done.
2. Write the result in the specification after the run. It creates a new commit, whose result would again be missing.
3. Read the report the test runner already produces, and keep the result out of the repository.

## Decision
Option 3. `keel-check evidence` joins the proofs of the plans changed by a branch with the JSON reports in `tests.resultsDir`. Vitest, Jest and Playwright are supported. Every test with the named title in the named file must have passed. For Playwright the last attempt counts.

With `tests.requireResults` a missing report blocks, and the Evidence section holds only runtime observations. New products start with the setting on. Elsewhere a missing report is a warning during 0.8.

The summary of the CI run shows criterion, expected value and the assertions found in the test, with commit and run. That comparison is the part only a person can do.

## Consequences
- An agent writes less: no result rows.
- The report comes from tests, which are code of the branch. It stops a hurried agent, not one that forges the file. For the same reason the check is not part of the protected run of ADR-0016, which executes nothing from the pull request.
- A test that expects the wrong value still passes. Only the reviewer catches that.
- Tests with a computed title, such as `it.each`, cannot be named by a proof. This limit existed before.
- A report older than the checked commit gives a warning, which happens when tests run before the commit.

## Rules affected
TST-14 is reworded. No exception.
