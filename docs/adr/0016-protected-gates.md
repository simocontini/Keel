# 0016 — Gates a pull request cannot change

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
ADR-0012 moved the gate settings to the target branch. Scripts and workflows still come from the branch under review, and three changes kept the CI green in a product with untested and undocumented code:

- `"lint": "true"` in `package.json`, or `eslint . || true`;
- `FRAMEWORK_BASE_REF: HEAD` in the workflow, which leaves the gates nothing to compare;
- `|| true` after `keel-check all`. `ci-policy` reports it, but the same change hides the report.

A check that runs inside the workflow of the pull request can always be removed by that pull request.

## Options
1. Rely on CODEOWNERS and a human review. A solo developer has no second reviewer, and nothing points at the relevant lines in a long diff.
2. Run the gates on `pull_request_target`. GitHub blocks this event by default in public repositories since 2 December 2026, and every user would have to change a repository policy.
3. Run them on `workflow_run`, whose definition also comes from the default branch, and report the outcome as a commit status.

## Decision
Option 3, with two checks that also run locally.

- `keel-gates.yml` installs Keel from the default branch without install scripts, checks out the pull request in a separate folder and runs `keel-check guard` on it. `guard` contains only the checks that read files. It never installs, imports or executes anything from the pull request.
- `ci-policy` accepts `workflow_run` and `statuses: write` only in this file, and only when it is identical to the shipped one. `keel sync` writes it and updates it.
- `gate-changes` blocks required scripts that cannot fail. Other changes to the gates can be legitimate, so they are warnings: a person decides.

## Consequences
- The status `Keel gates` protects `main` only when the repository rules require it. Without the rule it is information.
- Lint, type checks and tests need the project's code, so they stay in the `CI` workflow. The protected run makes sure that workflow and its scripts still contain them.
- Renaming the `CI` workflow or removing its pull request event means that the status never arrives, so a required status blocks the merge.
- `gate-changes` recognizes common ways to ignore a failure. A script that hides one inside another program is reported as a change, not blocked.
- Someone who can push branches to the repository can still write a workflow that posts a false `Keel gates` status. `ci-policy` rejects that workflow, but the two results compete for the same status. The warning list and the review remain the defence against a malicious collaborator.
- In a pull request that upgrades Keel, the protected run still uses the old version. A new version of `keel-gates.yml` is therefore a warning there, and is compared by the CI of the pull request.

## Rules affected
SEC-5, SEC-A3. No exception.
