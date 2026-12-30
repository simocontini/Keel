# 0012 — Gate settings come from the target branch

**Status** Accepted · 2026-12-30 · **Deciders:** @simocontini

## Context
The checks read `.framework/config.json` from the branch under review. A pull request that emptied `docs.sourceGlobs`, `specs.featureGlobs` and `tests.sourceGlobs` passed every gate with undocumented, unspecified and untested feature code. A branch could also set `workflow.mode` to `autonomous` for itself.

## Options
1. Keep reading the branch and rely on CODEOWNERS. This only works where branch protection is on.
2. Read the settings at the merge base with the target branch. A change needs one merge before it applies.
3. Compare both versions and accept only stricter values. "Stricter" is not defined for globs and mappings.

## Decision
Option 2, for every gate and for `keel workflow`. The working copy applies when the target branch has no settings yet, cannot be resolved or holds invalid JSON. The `project` gate still validates the workflow settings the branch proposes. The CLI prints a notice when the two versions differ.

## Consequences
- A new `tests.mappings` entry or CI command requirement goes into its own pull request before the code that needs it. To drop a required CI command, first merge the settings change, then change the workflow.
- `eslint.config.mjs`, package scripts and workflows are still read from the branch. CODEOWNERS and branch protection cover them.

## Rules affected
SEC-A3, TST-10. No exception.
