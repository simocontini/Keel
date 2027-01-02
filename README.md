# Keel AI framework

Shared development framework for teams that build software with AI coding agents
(Claude Code, Codex, Replit Agent, Cursor, Copilot). One set of rules, procedures
and **blocking gates** so that every project and every tool follows the same
architecture, naming, complexity, security and documentation practices.

Use Keel for development standards and tooling. Each project chooses its own
runtime and builds its own starter. Use optional blueprints for development tooling.

🇮🇹 [Versione italiana](README.it.md)

## Start here

> Current release: **v0.10.0**. [Release notes](docs/releases/v0.10.0.en.md)

**With Claude Code** (recommended if this is your first time):

1. Create an empty folder for your product and open Claude Code in it.
2. Install the Keel plugin:
   ```
   /plugin marketplace add simocontini/Keel
   /plugin install keel@keel
   ```
3. Type `/keel-new` followed by what you want to build, for example `/keel-new an admin dashboard for my shop`.
   Claude checks your tools, creates the project, asks a few questions and opens the first pull request.

Once set up, describe a change in plain language. Try “Add a button to export the filtered results”. In **balanced** mode the agent inspects the project, proposes a plan and waits for approval before editing. Say “Approved” to start work. After verification you get evidence and a draft PR or local handoff. A person reviews and releases.

You can also request one phase. See [modes and verification](docs/methodology/workflow.en.md#guided-changes).

| Optional command | Result |
|---|---|
| `/keel-research`, `/keel-design` | Technical evidence or a design comparison |
| `/keel-plan <request>` | Proposal only, without writing to the project |
| `/keel-build <plan>` | Execute the agreed plan and hand it over |
| `/keel-feature <idea>`, `/keel-fix <problem>` | Full workflow for a feature or fix |
| `/keel-verify`, `/keel-review` | Verification or review without automatic fixes |
| `/keel-done` | Verify and hand over existing work |
| `/keel-help` | Status and next step |

If another plugin already uses one of these names, type it with the plugin prefix, for example `/keel:keel-new`.
In an existing codebase, `/keel-new` offers to add Keel without rewriting your code.

**With another agent** (Codex, Cursor, Replit Agent): start from the `Keel-starter` template, see the
[getting started guide](docs/getting-started.en.md). **To wire Keel into a project by hand**: [Quick start](#quick-start).

## Principles
1. **One source of truth across tools** — `AGENTS.md` + Agent Skills, thin adapters per tool ([ADR-0001](docs/adr/0001-cross-tool-open-standards.md)).
2. **Enforcement first** — what can be checked automatically blocks the pull request, and every other rule names the person who checks it ([ADR-0002](docs/adr/0002-enforcement-first-blocking-gates.md)). Of the 142 core rules, 48 are automatic, 24 are automatic in part and 70 rely on people: human review, branch protection or instructions to the agent. The gates check the process; a person still has to confirm that the code does the right thing.
3. **Same workflow for humans and agents** — classify, specify, test first, implement, verify, document, human review ([workflow](docs/methodology/workflow.en.md)).
4. **Versioned like code** — git tags, semver, changelog ([ADR-0003](docs/adr/0003-distribution-and-languages.md)).

## What is inside

| Layer | Path | Content |
|---|---|---|
| Constitution | `templates/AGENTS.md` | Principles and hard rules every project starts from |
| Standards | `standards/` | Rules with stable IDs: ARC, NAM, CPX, CMT, TST, DOC, SEC, DEP, GIT, API, DB, ERR, INF; profile `ts-fullstack` with FE/BE folder structure |
| Methodology | `docs/methodology/` | State-machine workflow, task classes S/M/L, Definition of Done |
| Skills | `skills/` | `small-change`, `guided-change`, `technical-research`, `architecture-design`, `execute-plan`, `verify-change`, `deliver-change`, `write-spec`, `plan-work`, `new-feature`, `new-endpoint`, `new-migration`, `tdd`, `debug-systematically`, `verify-done`, `review-change`, `refactor-complexity`, `update-dependency`, `update-docs`, `security-review`, `write-adr`, `adopt-keel`, `bootstrap-mvp` |
| Enforcement | `eslint/`, `checks/`, `bin/` | ESLint preset (complexity, size, naming, layer boundaries, JSDoc) and `keel-check` gates (adapters, api, ci-policy, dependencies, docs, eslint-disables, evidence, exceptions, gate-changes, project, rule-ids, secrets, specs, tests) |
| Templates | `templates/` | CI workflow, PR template, CODEOWNERS, ADR template, `.framework/` config |
| Installer | `installer/`, `bin/keel.mjs` | `keel init/sync/status`: vendored rules, skills and adapters for Claude Code, Codex, Replit, Cursor, Copilot ([ADR-0004](docs/adr/0004-adapters-and-vendored-rules.md)) |
| Claude plugins | `.claude-plugin/`, `plugins/keel/`, `plugins/keel-guard/` | Marketplace `keel`: the `keel` plugin (commands, skills, session hint) and the `keel-guard` hooks plugin ([ADR-0010](docs/adr/0010-claude-code-plugin.md)) |
| Blueprints | `blueprints/` | Opt-in tooling: `devcontainer`, `ci-contract-db`, `iac-adr` ([ADR-0005](docs/adr/0005-blueprints-and-optional-iac.md)) |

Check the [recommended skills](docs/methodology/recommended-skills.en.md) when opening a project. Ask before installing any external skill.

The default [TypeScript profile layout](standards/profiles/ts-fullstack/structure.md) contains directory READMEs and framework tooling. The [Notes reference](examples/notes/README.md) stays in this repository.

## Quick start

The framework repository is public: install it over HTTPS from a release tag, with no SSH key
or deploy key. To try an unreleased revision, replace `v0.10.0` in the command with the full
commit SHA. See the [installation guide](docs/getting-started.en.md).

```sh
pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#v0.10.0" "eslint@^10.17.0" "typescript@~5.9.3"
pnpm exec keel init
pnpm exec keel-check all --base origin/main
```

In Claude Code, install the `keel` plugin as in [Start here](#start-here): it also enables the `keel-guard` hooks.

```js
// eslint.config.mjs
import { createConfig } from "@keel/ai-framework/eslint";
export default createConfig({ typed: true, tsconfigRootDir: import.meta.dirname });
```

## Roadmap
- **v0.1** — standards, methodology, skills, ESLint preset, `keel-check`, templates.
- **v0.2** — `keel init/sync/status` installer; adapters for Claude Code, Codex, Replit, Cursor, Copilot; Claude marketplace with the `keel-guard` hooks plugin; `adapters` gate.
- **v0.3** — blueprints: devcontainer/docker-compose with Postgres, `ts-fullstack-skeleton` project template, optional IaC through ADR; contract/migration CI workflow; INF standard.
- **v0.4** — notes reference feature, removable blueprint files, and installation into existing projects. [Release notes](docs/releases/v0.4.0.en.md)
- **v0.5** — `keel` Claude Code plugin with the `/keel-*` commands and the Keel skills, for users new to the framework; workflow skills for spec, plan, verification, review, adoption and dependency updates. [Release notes](docs/releases/v0.5.0.en.md)
- **v0.6** — guided changes from a plain-language request, complete plans approved before the code, verified evidence and `keel workflow`. [Release notes](docs/releases/v0.6.0.en.md). v0.6.1 adds the MIT licence, gate settings read from the target branch and code owners for each product. [Release notes](docs/releases/v0.6.1.en.md)
- **v0.7** — checks a pull request cannot switch off, review alone or in a team with `keel protect`, rules against empty tests, ESLint 10. [Release notes](docs/releases/v0.7.0.en.md)
- **v0.8** — results read from the tests, a register of exceptions with an end date, optional mutation testing of changed calculations. [Release notes](docs/releases/v0.8.0.en.md)
- **v0.9** — a short path for small changes, fewer interruptions and shorter agent instructions. [Release notes](docs/releases/v0.9.0.en.md)
- **v0.10** — guided upgrades with `keel sync`, diagnosis in `keel status` and a list of stable names. [Release notes](docs/releases/v0.10.0.en.md)
- **Next** — MCP server and Replit template.

For a hands-on import and agent session, use the [Replit workflow checklist](docs/replit-rehearsal.en.md). To check a coding agent on a new product, use the [MVP rehearsal](docs/mvp-rehearsal.en.md).

## Licence
Keel is released under the [MIT licence](LICENSE). You can use, change and sell what you build with it. Your product's code is yours: `keel init` puts the Keel licence in `.framework/LICENSE`, never in the project root. Keep that file and the `NOTICE.md` files, which credit Superpowers, the Replit Agent Skills and shadcn/ui.

## Development
```
pnpm install --frozen-lockfile
pnpm run lint
pnpm run test
node bin/keel-check.mjs all --base origin/main
```
Rules for changing the framework: [AGENTS.md](AGENTS.md). To publish a version: [release guide](docs/releasing.en.md). Names you can rely on: [what stays stable](docs/stability.en.md).
