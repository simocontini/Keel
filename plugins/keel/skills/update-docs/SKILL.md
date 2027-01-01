---
name: update-docs
description: Update project documentation at the end of every task so the docs check passes and the docs stay true (feature pages, CHANGELOG, README, glossary, ADR status, lessons). Use before opening or updating any pull request that changes code.
---

# Update docs

Rules: `.framework/standards/core/06-documentation.md`.

1. Find the base: the pull request's target branch, else what `keel-check` resolves without `--base` (`FRAMEWORK_BASE_REF`, then `baseRef` in `.framework/config.json`, default `origin/main`); when that remote ref does not exist yet, use the local branch name. The base must be a commit other than `HEAD`: if it resolves to `HEAD` (for example work committed straight on local `main`), ask the user which commit to compare against. List what changed: `git diff --name-only <base>...HEAD`.
2. For each user-visible change:
   - `docs/features/<feature>.md`: behaviour, roles, rules, edge cases, API operations; remove what no longer exists;
   - `CHANGELOG.md` under `## Unreleased` → Added / Changed / Fixed / Removed / Security, one line each, user language.
3. New commands, env variables or setup steps → `README.md` (and `AGENTS.md` if agents need them; keep it ≤ 200 lines).
4. New domain terms or non-English terms → `docs/glossary.md`.
5. Decisions taken → ADR (`write-adr`); ADR implemented → update its status line.
6. Something surprising learned (pitfall, root cause, tool behaviour) → `docs/lessons/<topic>.md` with the symptom, cause and rule; link it from the relevant doc.
7. Bilingual guides (`*.en.md` / `*.it.md`): update both in the same commit.
8. Prefer one line in `CHANGELOG.md` over an exception. If truly nothing needs documenting, propose a `DOC-1` entry in `.framework/exceptions.json` with `rule`, `paths`, `reason`, `approvedBy`, `date` and `expires` (within 90 days). Use the code owner for `approvedBy`, and tell the user they approve it by merging.
9. Commit the documentation (or the exception) first: the check reads only committed changes. Then run `pnpm exec keel-check docs --base <base>` on that commit.
