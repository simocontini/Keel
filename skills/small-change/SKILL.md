---
name: small-change
description: Make a small, low-risk change with one short approval, a test first and no spec or plan. Use for a fix, a text or a single calculation in up to 3 source files of one area. Not for permissions, payments, data, API contracts, dependencies or larger work (use guided-change).
---

# Make a small change

This skill is complete: do not load the planning, spec or delivery skills for it. Answer in the user's language.

## 1. Check that it is small
Read the request, the code it touches, its tests and `docs/features/<feature>.md` when it exists. All of these must hold:

- up to 3 source files in one feature or folder, about 80 changed lines;
- no permission, sign-in, payment, personal data, schema, route, API contract, dependency or configuration;
- clear requirements, easy to undo, and no change to criteria that an agreed plan covers.

Otherwise use `guided-change`. `keel-check` derives the same class from the diff and rejects a larger change without a plan.

For a bug, find the cause first, and look for other code with the same cause.

If the work outgrows these limits while you are doing it, stop before writing more, say so and continue with `guided-change`.

## 2. Show it and wait
In one message give: what changes and where, the cases you will test with the expected value of each, and anything you had to assume. Show the lines themselves when they are few. If something that matters is missing, ask for it and add what you would choose. Ask for a yes and **stop**.

Read `pnpm exec keel workflow` first. Do it without asking, and say so, when:
- only comments or visible text change, the request says exactly what, and `phase` is not `ask`; or
- it prints `"plan": "auto"`.

## 3. Do it
1. On a topic branch, write the tests, run them and see them fail for the expected reason. Take the expected values from the request, not from your code. Include limits and invalid input.
2. Write the smallest code that passes. Keep to the layers and names of the nearby code, with JSDoc on exported functions.
3. Add one line to `CHANGELOG.md`. If behaviour described in `docs/features/` changes, update it there.
4. Run lint, typecheck and tests, commit, then run `pnpm exec keel-check all`. Fix the cause of every failure. If `specs` prints "Full path", continue with `guided-change`.

A change to comments or visible text needs no new test.

## 4. Hand it over
Say what changed, which cases are tested with their expected values, what you did not check, and the exact commit. When the user wants it on GitHub, push the topic branch and open one draft PR with the repository's template. Never approve, mark ready or merge.
