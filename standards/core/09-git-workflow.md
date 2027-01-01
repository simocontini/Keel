# GIT — Branches, commits and pull requests

| ID | Rule | Enforcement |
|---|---|---|
| GIT-1 | `main` is protected: changes arrive only through pull requests with green CI that a person has read and decides to merge. With `workflow.review: team` another person approves them first. An agent never approves or merges. | GitHub rules set by `keel protect`; review |
| GIT-2 | Branch names: `<type>/<short-topic>` (`feat/notes-search`, `fix/login-redirect`); agents MAY use their tool prefix (`claude/…`, `codex/…`). | review |
| GIT-3 | Commit messages follow Conventional Commits: `<type>(<scope>): <imperative summary>`; types `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `ci`, `build`, `revert`. Body explains why. | review |
| GIT-4 | One logical change per commit; refactoring and behaviour changes are separate commits (`CPX-R1`). | review |
| GIT-5 | A PR uses the template in `.github/pull_request_template.md`: task class, workflow checklist, docs impact, security impact, test evidence. | review |
| GIT-6 | PR size SHOULD stay under ~400 changed lines excluding generated code; larger changes are split or justified. | review |
| GIT-7 | No force push on shared branches; no history rewrite of others' commits. | branch protection |
| GIT-8 | Generated code is committed only when the toolchain requires it, and CI checks it is fresh (regenerate → no diff). | CI |
| GIT-9 | Agent-authored commits carry the tool's attribution trailer so reviewers know the origin. | review |
