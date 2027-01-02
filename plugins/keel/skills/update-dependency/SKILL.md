---
name: update-dependency
description: Update dependencies safely, one package at a time, with its changelog read, the approval entry updated and the full checks run between updates. Use when asked to upgrade, bump or patch a package, when an audit reports a vulnerable version, or when keel-check dependencies fails after a version change. Not for adding a new package (use guided-change).
---

# Update a dependency

Rules: `.framework/standards/core/08-dependencies.md` (DEP-1…DEP-6), `07-security.md`.

The commands use pnpm. A project adopted on npm or Yarn (`adopt-keel`) uses its own manager and lockfile instead: `npm outdated`, `npm audit`, `npm install <package>@<target>`, `npm ls <package>` and `overrides` in `package.json` (Yarn 1: `yarn outdated`, `yarn audit`, `yarn upgrade`, `yarn why`, `resolutions`; Yarn 2 and later: `yarn upgrade-interactive` to list updates (Yarn 2 and 3 need the `interactive-tools` plugin: importing it changes `.yarnrc.yml`, so get the user's approval first, or list the published versions with `yarn npm info <package> --fields versions` (Yarn 2.1 and later; on Yarn 2.0, ask the user to approve upgrading Yarn) and compare them with the declared range instead), `yarn npm audit --all --recursive` (from Yarn 2.4; Yarn 2.0 to 2.3 have no audit command, so ask the user to approve upgrading Yarn to 2.4 or later before the audit), `yarn up`, `yarn why`, `resolutions`), then commits its own lockfile.

One package (or one set that must move together, like `react` and `react-dom`) per commit; a major version is its own PR (DEP-5). Never add a new package here: that needs the user's approval first (SEC-A2, DEP-2).

## 1. Inventory
1. `pnpm outdated -r` and `pnpm audit` (read-only). List each candidate with current → target version, kind (patch, minor, major) and reason (security, bug, feature).
2. Order: security fixes first, then patches, then minors, majors last and separately. Skip what has no reason to move.
3. Show the list to the user before a major upgrade or anything touching auth, crypto, the database driver or the build.

## 2. Before each update
Run `verify-done` on the current branch so you know the baseline is green. Read the package's changelog or release notes from the current version to the target: breaking changes, deprecations, new peer dependencies, licence changes.

## 3. Update one
1. `pnpm up -r <package>@<target>` (exact target, no `latest`). For `@keel/ai-framework`, which is a Git dependency, use the full spec instead: `pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#<tag-or-commit>"` (add `-w` only in a pnpm workspace, where it targets the root that pnpm otherwise refuses; outside a workspace `-w` fails; keep the section the project declares it in: drop `-D` when it is in `dependencies`, or show the move and get it approved). Check `pnpm-lock.yaml` changed only where expected. A vulnerable package that is only transitive does not move this way: find the direct dependency that pulls it in (`pnpm why -r <package>`) and update that one, or, with the user's approval, add a `pnpm.overrides` entry with the fixed range and a comment in the PR, run `pnpm install` (not frozen) so the lockfile follows it, and keep the override and the lockfile uncommitted until step 6 commits them together; then run `pnpm audit` again to confirm the finding is gone.
2. Update `.framework/approved-dependencies.json`: one entry for each changed declaration, with its `section` and `spec` together copied from the manifest (`devDependencies`, `^19.1.0`), plus `reason`, `approvedBy` and `date` (DEP-1). A package declared in two sections or two workspaces needs one entry per distinct section and spec. A name-only baseline entry approves none of them.
3. For `@keel/ai-framework`, run `pnpm exec keel sync` now and follow the list it prints, from the top: show the user the optional steps and the files with a newer template before you change them. Commit the result with the update.
4. Run the working-tree checks of `verify-done` (typecheck, lint, tests, build).
5. A failure → `debug-systematically`. Adapt the code to the new API with tests (`tdd`), or revert this one package and report why. Never pin around a failing test or disable a rule to get green.
6. Commit: `chore(deps): update <package> <from> → <to>` with the reason and the changelog notes that mattered. Then, with a clean working tree (the check reads the manifests on disk), run `pnpm exec keel-check dependencies --base <base> --verify-registry`.

## 4. Next
Repeat for the next package. At the end run `update-docs` (CHANGELOG "Security" or "Changed" when users or operators notice it), commit, run the full `verify-done` on that commit and open the PR with the list of updates, the reasons and the evidence. 
