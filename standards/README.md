# Standards

Rules are written in English and identified by a stable ID (e.g. `CPX-1`).
Agents and reviewers cite the ID in review comments and commit messages.
In tracked files, the listed rule prefixes are reserved for these IDs. Link to
external tickets when they use the same prefixes (for example, an issue tracker
link with a ticket key in its URL).

**Keywords.** MUST / MUST NOT are blocking. SHOULD is the default: deviating needs
a reason written in the PR. MAY is optional.

**Enforcement column.** Every MUST names how it is enforced:
`eslint` (preset `@keel/ai-framework/eslint`), `keel-check <name>`, `ci-policy`,
`typecheck`, `tests`, or `review` (human review, checked through the PR template).
A MUST enforced only by `review` is a candidate for automation: open an issue.
`SEC-A*` rules are instructions to the agent; `keel-guard` blocks some of the violations in Claude Code.

**Levels.** A rule is automatic when a lint rule, a check, the CI or a project test verifies it,
automatic in part when a person verifies the rest, and human otherwise. The READMEs state the
counts, and `test/release-docs.test.mjs` computes them from the tables below.

## Core (stack-agnostic)

| File | Prefix | Topic |
|---|---|---|
| [core/01-architecture.md](core/01-architecture.md) | `ARC` | Layers, separation of data, logic and presentation |
| [core/02-naming.md](core/02-naming.md) | `NAM` | Files, identifiers, functions, booleans |
| [core/03-complexity.md](core/03-complexity.md) | `CPX` | Cognitive complexity and size limits |
| [core/04-comments.md](core/04-comments.md) | `CMT` | Doc comments and inline comments |
| [core/05-testing.md](core/05-testing.md) | `TST` | Test levels, test-first, characterization tests |
| [core/06-documentation.md](core/06-documentation.md) | `DOC` | Docs updated with every feature, ADRs, changelog |
| [core/07-security.md](core/07-security.md) | `SEC` | Application, CI and AI-agent security |
| [core/08-dependencies.md](core/08-dependencies.md) | `DEP` | Adding and updating dependencies |
| [core/09-git-workflow.md](core/09-git-workflow.md) | `GIT` | Branches, commits, pull requests |
| [core/10-api-contracts.md](core/10-api-contracts.md) | `API` | Contract-first APIs, validation, errors |
| [core/11-database.md](core/11-database.md) | `DB` | Versioned migrations, expand/contract, data access |
| [core/12-error-handling.md](core/12-error-handling.md) | `ERR` | Errors, logging, observability |
| [core/13-infrastructure.md](core/13-infrastructure.md) | `INF` | Dev environments, platform choice, infrastructure as code |
| [core/14-ui.md](core/14-ui.md) | `UI` | Design system, tokens and reuse of shared components |

## Profiles (stack-specific)

| Profile | Stack |
|---|---|
| [profiles/ts-fullstack](profiles/ts-fullstack/README.md) | TypeScript, React + Vite, Node HTTP API, PostgreSQL, OpenAPI, pnpm monorepo |

A project adopts the core plus exactly one profile. Project-specific rules live in
the project's own `AGENTS.md` and `docs/`, never in this repository.
