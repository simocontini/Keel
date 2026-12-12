---
name: keel-feature
description: Build a new feature in a Keel project the Keel way - spec with acceptance criteria, plan, tests first, implementation - explaining each step to the user. Use when the user runs /keel-feature.
argument-hint: "[describe the feature]"
disable-model-invocation: true
---

# /keel-feature: build a feature

The user may be new to software development. Reply in the user's language, say in one plain sentence what each step is for, and ask one question at a time. The feature as the user described it: $ARGUMENTS

## 1. Check the starting point
1. Run `pnpm exec keel status`. If Keel is not installed (no `.framework/lock.json`), or this is the Keel starter (`package.json` named `keel-starter`) without a completed bootstrap in `.framework/project.json`, stop and suggest `/keel-new`. A project adopted with `adopt-keel` has the lock and no `project.json`: it is ready. If `keel status` says the custom design tokens are not applied yet, stop and suggest `/keel-new`, which finishes that step.
2. Run `git status`. If there are uncommitted changes, show them and ask whether to finish them first with `/keel-done` (which moves changes made on the target branch to a new branch) or to set them aside with `git stash`. Do not discard anything.
3. If the description above is empty, ask what the feature should let someone do, and for whom.
4. Create a branch from the up-to-date target branch (`baseRef` in `.framework/config.json`, default `main`), named `feat/<feature>` with a short kebab-case name. When that ref does not exist (`git rev-parse --verify <baseRef>` fails, as with `origin/main` in a project kept local), branch from local `main` instead.

## 2. Agree on what to build
Follow the `write-spec` skill: it writes `docs/features/<feature>.md` with numbered acceptance criteria, asking the user one question at a time. Show the user the criteria in plain words and wait for their approval before any code. For a feature with more than a few steps, follow `plan-work` next and show the plan's steps.

## 3. Build it
Follow the `new-feature` skill. Its intake classifies the task (a class L change needs an ADR first, with `write-adr`); in its Specify section keep the spec the user just approved. It calls `new-endpoint` for API changes, `new-migration` for database changes and `tdd` for every behaviour: each acceptance criterion gets a test that fails before the code that makes it pass. Commit after each green step with a message that names the criterion.

After each step tell the user, in one line, which criterion now works.

## 4. Finish
When every criterion has a passing test, tell the user and suggest `/keel-done` to run every check and open the pull request. Do not open it here.
