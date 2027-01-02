# 0024 — The upgrade says what is left to do

**Status** Accepted · 2027-01-02 · **Deciders:** @simocontini

## Context
`keel sync` rewrites managed files and stays silent about the rest: migration steps, files the project owns whose template changed, the approval of the new version. People had to find them in the changelog. A trial upgrade of a product created with 0.6.0 showed three failures: the documented install command stops in a workspace, nothing names the changed templates, and `keel status` asks for a file that 0.6.1 added and `keel sync` does not create.

## Options
1. Overwrite project-owned files, or merge them. It risks the project's own work.
2. A three-way merge with the old template. It needs every old version of every template in the package.
3. Print what a person, or an agent, has to do.

## Decision
Option 3. After an upgrade `keel sync` prints the approval, the `Migration:` notes of every release in between, the project-owned files whose template changed, and the plugin commands. `--from` prints them again.

- The changelog is the only source of the steps. An entry ends with `Migration: …` or `Migration (optional): …`.
- `installer/template-history.json` says in which release each template was added and last changed. `release.mjs prepare` updates it. It covers releases from 0.4.0, so upgrades from existing products work at once.
- A template newer than the project is named but not created, because it may need other files. The lock file records it in `notCreated`, and `keel status` does not ask for it.
- CI creates a product with 0.6.0 and with the latest release, upgrades it and follows only the printed steps.
- [What stays stable](../stability.en.md) lists the names a release cannot change without notice.

## Consequences
- The steps are in English, the language of the changelog.
- A missing `Migration:` note stays invisible until the upgrade job fails.
- The CI gains a job of a few minutes.

## Rules affected
None.
