# 0018 — Releases run from a maintainer script

**Status** Accepted · 2027-01-01 · **Deciders:** @simocontini

## Context
Version 0.6.1 needed manual changes in eleven files, a tag, a GitHub release and a pull request in Keel-starter. For a while the install commands on `main` named a tag that did not exist, and nothing checked the public install afterwards.

## Options
1. A workflow that tags every new version on `main`. It needs `contents: write`, which SEC-5 forbids, and a stored token that can write to Keel-starter.
2. A script that a maintainer runs with their own login.
3. Install commands that always use `main`. Products would receive unreleased changes.

## Decision
Option 2. `.github/scripts/release.mjs` has four steps: `prepare`, `publish`, `starter` and `verify`. The steps that change something only describe it until `--yes`. `publish` accepts one commit: the latest of `main`, with a passing CI. A person still writes the release notes, and reviews and merges both pull requests.

## Consequences
- No workflow can write to the repository, and no token is stored.
- A release needs a person with write access to both repositories.
- The time between the merge and the tag becomes one CI run, not zero. The [release guide](../releasing.en.md) says how to keep it short.
- The script is not part of the installed package.

## Rules affected
SEC-5. No exception.
