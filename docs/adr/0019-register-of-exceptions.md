# 0019 — One register for exceptions

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
A commit trailer (`Docs-Impact`, `Spec-Impact`) or a line in the pull request (`Tests-Waiver`) switched a check off for the whole pull request. An agent could write it, the check passed with a quiet note, and nobody could list the exceptions of a project or know when they would end. In a bootstrapped product `Spec-Impact` did not even work, because the plan check ignored it.

## Options
1. Accept the old forms only from people. Git and GitHub do not tell an agent from the developer whose login it uses.
2. Remove exceptions. Generated or moved code then blocks work for no benefit, and people look for other ways around the checks.
3. Keep them in a reviewed file with a scope and an expiry, and make their use visible.

## Decision
Option 3. `.framework/exceptions.json` lists the rule, the files, the reason, the approver and the expiry, at most 90 days away. Entries cannot start with a wildcard. The file is read from the branch, like the dependency approvals, so one pull request can add an exception and use it. The checks warn about every exception used, `gate-changes` reports the change to the file, and CODEOWNERS covers it.

`keel-allow-secret` stays in the code. It covers one line, while an entry of the register would stop the search for secrets in a whole file. The check now shows each new marker to the reviewer.

Dependencies keep their own file, because an approval there has no end date.

## Consequences
- `approvedBy` is a statement. The approval is the merge, or the code owner's review in a team (ADR-0017).
- An entry covers every pull request that changes its files until it expires. The warnings repeat each time.
- An expired entry fails the check even in an unrelated pull request. A warning starts two weeks earlier.
- The old forms work during 0.8 with a warning.

## Rules affected
DOC-1, TST-12 and SEC-A3 are reworded. No exception.
