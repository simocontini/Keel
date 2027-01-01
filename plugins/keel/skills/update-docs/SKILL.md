---
name: update-docs
description: Bring feature pages, CHANGELOG, README, glossary, ADR status and lessons in line with a change, so that the docs check passes and the docs stay true. Use before opening or updating any pull request that changes code. Not for a new spec (use write-spec) or a new decision (use write-adr).
---

# Update docs

Rules: `.framework/standards/core/06-documentation.md`.

1. List the changes: `git diff --name-only <base>...HEAD`, with `<base>` as in `verify-done` section 2. If it resolves to `HEAD`, for example after commits straight on `main`, ask which commit to compare with.
2. For each visible change update `docs/features/<feature>.md` (behaviour, roles, rules, edge cases, API) and remove what no longer exists. Add one line to `CHANGELOG.md` under `## Unreleased`, in the user's language.
3. New commands, variables or setup steps go in `README.md`, and in `AGENTS.md` if agents need them (at most 200 lines).
4. New terms go in `docs/glossary.md`. Decisions go in an ADR (`write-adr`); update the status of one you implemented.
5. Something surprising you learned goes in `docs/lessons/<topic>.md`: symptom, cause and rule, linked from the relevant page.
6. Update both languages of a bilingual guide in the same commit.
7. Prefer a line in `CHANGELOG.md` to an exception. If nothing needs documenting, propose a `DOC-1` entry in `.framework/exceptions.json` with `rule`, `paths`, `reason`, `approvedBy` (the code owner), `date` and `expires` (within 90 days), and tell the user that merging approves it.
8. Commit, then run `pnpm exec keel-check docs --base <base>`: it reads only commits.
