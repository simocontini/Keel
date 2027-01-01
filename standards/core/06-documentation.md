# DOC — Documentation

Documentation is part of the feature, not a follow-up.

| ID | Rule | Enforcement |
|---|---|---|
| DOC-1 | A pull request that changes source code MUST change documentation (`docs/`, a `README`, `CHANGELOG.md`) or have a `DOC-1` exception in `.framework/exceptions.json` (SEC-A3). | `keel-check docs` |
| DOC-2 | `CHANGELOG.md` gets an entry for every user-visible change, under `Unreleased`, grouped as Added / Changed / Fixed / Removed / Security. | review |
| DOC-3 | Each feature has a page in `docs/features/<feature>.md` describing behaviour, roles, rules, edge cases and the API operations it uses, with an "Acceptance criteria" list. The spec is committed before or with the first code change of the feature; `docs/features/_template.md` is the starting point. A small change, as `keel-check` derives it from the diff, needs no new spec. | `keel-check specs` |
| DOC-13 | Show the complete plan before approval. For planned work keep the scope, risks, rollback, ordered tasks, paths, proofs, observations and append-only revision reasons in the feature spec. Reconfirm material changes. | `keel-check specs` checks links and Git history. Reviewers compare the actual proposal and consent because Git cannot authenticate chat. |
| DOC-4 | Architectural decisions are recorded as ADRs in `docs/adr/NNNN-title.md` (template in `templates/adr/`). ADRs are never edited after acceptance: a new ADR supersedes the old one. | review |
| DOC-5 | The root `AGENTS.md` stays short (≤ 200 lines): principles, commands, pointers. Details go to `docs/` and skills. | review |
| DOC-6 | Lessons learned (a bug cause, a tool pitfall, a non-obvious constraint) become a rule, a test or a doc entry in `docs/lessons/` within the same PR, not a private note. | review (workflow state 9) |
| DOC-7 | Docs state facts with dates and versions; claims of "done/verified" link to the test or CI run that proves them. | review |
| DOC-9 | Framework files installed by `keel init` (`.framework/standards|methodology|templates|tooling`, `.agents/skills`, generated adapters) are managed: never edit them in the project; change the framework and run `keel sync`. | `keel-check adapters` + keel-guard hook |
| DOC-8 | Language: rules, ADRs and code comments in English; user guides MAY be bilingual (`*.en.md`, `*.it.md`). Both versions change in the same PR. | review |
| DOC-11 | `AGENTS.md` is the canonical agent entry point. Framework instruction adapters only refer to that file. | `keel-check adapters` |
| DOC-12 | A product started from the Keel starter records its product summary and design choices (design system, brand accent, logo, assistant, interface language) and code owner in `.framework/project.json`, created by `keel bootstrap`. Agents read it before product or UI work and change it only through a reviewed PR. | `keel-check project` validates the file; a missing file fails when `project.required` is true in `.framework/config.json` (set in the starter), except in a GitHub template repository (`FRAMEWORK_TEMPLATE_REPOSITORY` from `github.event.repository.is_template`, enforced by `ci-policy`) |
| DOC-10 | Rule IDs cited in code or documentation MUST be declared in the core standards. | `keel-check rule-ids` |

## Minimum documentation set of a project

```
AGENTS.md                 constitution for humans and agents (from templates/AGENTS.md)
CLAUDE.md                 "@AGENTS.md" (Claude Code entry point)
README.md                 what it is, how to run it, how to test it
CHANGELOG.md
docs/
  architecture.md         layers, modules, data flow (one diagram)
  glossary.md             domain terms and allowed non-English words
  features/<feature>.md   one page per feature
  adr/NNNN-*.md           decisions
  lessons/                lessons learned, linked from AGENTS.md when relevant
  runbooks/               operational procedures (deploy, rollback, incident)
```

The `update-docs` skill applies these rules at the end of every task.
