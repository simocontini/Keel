# Getting started

## 0. Start a new product from the starter

With Claude Code the shortest path is the `keel` plugin: open Claude Code in an
empty folder, run `/plugin marketplace add simocontini/Keel` and
`/plugin install keel@keel`, then `/keel-new` followed by what you want to build.
The command checks Node.js, pnpm and Git, runs `keel new` and the `bootstrap-mvp`
skill below. After setup, describe changes in plain language.
The rest of this section
works with every agent.

For a new product (MVP), do not install the framework by hand and do not build
in this repository. On GitHub open the `Keel-starter` repository,
choose **Use this template**, name the new repository after the product, and
open it in your coding agent (Claude Code, Codex, Cursor or Replit Agent).

When you start from a prompt in an empty workspace instead (for example a new
Replit app), ask the agent to run one command first. It copies the starter into
the current folder, runs `pnpm install` and prints the next steps for the agent.
It refuses a folder that already holds a project, and `--ref` picks a starter
branch or tag:

```sh
npx --yes --package github:simocontini/Keel keel new
```

A prompt that works in Replit Agent and Claude Code:

```text
Run `npx --yes --package github:simocontini/Keel keel new` in the project root, then do what it prints.
I want an admin dashboard for <who uses it>.
```

The starter already contains the framework installation. On first open the
agent reads `AGENTS.md`, finds no `.framework/project.json` and runs the
`bootstrap-mvp` skill. The skill asks:

1. the product name, a one-sentence summary, the first feature's acceptance criteria
   and the GitHub user or team that reviews changes to the checks;
2. whether you have a design system. Without one it uses the Keel Admin UI default
   and asks for the brand colour, the logo, whether the product has an AI
   assistant, and the interface language.

It then runs the deterministic command. The command renames the project, installs
the `web-vite-shadcn` web app (React, Vite, Tailwind v4, shadcn/ui primitives on
the Keel tokens), adds the Keel Admin UI components and their reference docs when
that design system is chosen, applies the brand colour and the interface language,
pre-approves the blueprint's exact dependencies and records the answers (DOC-12):

```sh
pnpm exec keel bootstrap --name "Acme console" --summary "Back office for Acme operators" \
  --design keel-admin-ui --accent "#2557D6" --assistant no --locale it-tu --owner @your-name
```

| Option | Values | Default |
|---|---|---|
| `--design` | `keel-admin-ui`, `custom` (needs `--source <path>`; the agent then maps the tokens, and `keel status` reports it until done) | `keel-admin-ui` |
| `--accent` | hex colour | `#2557D6` |
| `--logo` | path of an SVG inside the project | none |
| `--assistant` | `yes`, `no` | `no` |
| `--locale` | `it-tu`, `it-lei`, `en` | `it-tu` |
| `--owner` | GitHub user or team written in `.github/CODEOWNERS`, such as `@your-name` or `@your-org/tech-leads` | placeholder, reported by `keel status` |
| `--tools`, `--dry-run`, `--force` | as for `keel init`; `--force` replaces an existing project file and keeps a `brand.css` edited since the last bootstrap | |

`keel status` tells you what is wrong and, under each problem, what to do: version of Node.js and pnpm, dependencies that are no longer maintained, approvals, code owners, texts left from the starter. Run it when you join a project or when something does not start. With `--remote` it also reads the rules on GitHub.

`keel status` warns while the project file is missing, and `keel-check project`
fails when the file does not follow the schema or points to missing files. In the starter, `project.required` is
true in `.framework/config.json`, so the check also fails while the file is missing.
The starter's own template repository is the exception: its CI sets
`FRAMEWORK_TEMPLATE_REPOSITORY: ${{ github.event.repository.is_template }}`, and the
check accepts the missing file only when GitHub reports a template repository. The
`ci-policy` check rejects any other value. Until the bootstrap the starter's `test`
script is a placeholder; `keel bootstrap` replaces it with the web blueprint's script.
The sections below cover adopting the framework in an existing project. An agent can do it with the `adopt-keel` skill: it follows these steps, maps the current architecture into `docs/architecture.md` and `AGENTS.md`, and lists the gaps without rewriting working code. Before `keel init` the skill is not in the project yet, so start the agent with: "Follow https://github.com/simocontini/Keel/blob/main/skills/adopt-keel/SKILL.md to adopt Keel in this repository."

## 1. Install the package

Use Node.js 22.18 or later. The framework repository is public, so pnpm
fetches it over HTTPS with no SSH key, deploy key or CI secret. Install the
framework with ESLint 10 and TypeScript 5.9 from the project root.

```sh
pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#v0.10.0" "eslint@^10.17.0" "typescript@~5.9.3"
```

To try an unreleased revision, pin the same URL to the full commit SHA of a
framework revision you can fetch. Replace `FULL_COMMIT_SHA` in the command.

```sh
pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#FULL_COMMIT_SHA" "eslint@^10.17.0" "typescript@~5.9.3"
```

The lockfile records the commit behind the tag, so `pnpm install --frozen-lockfile`
in CI installs the same revision. Record the framework in
`.framework/approved-dependencies.json` with the exact spec, like any other
dependency (DEP-1).

The framework's own `consumer-smoke` job installs a package packed from its
current checkout, so that job can run before the release tag exists.

## 2. Run the installer
```
pnpm exec keel init                                   # all tools, profile ts-fullstack, gates on
pnpm exec keel init --tools claude,codex,replit       # only some tools
pnpm exec keel init --no-gates                        # adoption first, CI gates later
pnpm exec keel init --dry-run                         # show what would change
```

| Created | Kind |
|---|---|
| `AGENTS.md`, `CHANGELOG.md`, `docs/glossary.md`, `.github/pull_request_template.md` | owned: created once, then yours |
| `eslint.config.mjs`, `.framework/config.json`, `approved-dependencies.json`, `action-pins.json`, `.github/workflows/ci.yml`, `.github/CODEOWNERS` | owned, only with gates |
| `.framework/standards/`, `.framework/methodology/`, `.framework/templates/adr/` | managed: vendored rules |
| `.agents/skills/*` (Codex, Cursor, Copilot, Replit) | managed: skills. Claude Code takes them from the `keel` plugin; `keel sync` removes the `.claude/skills/*` copies of earlier versions that were not edited |
| `CLAUDE.md`, `replit.md`, `.cursor/rules/keel-framework.mdc`, `.github/copilot-instructions.md` | reference-only adapters for selected tools |
| `.claude/settings.json` (keys merged), first line of `replit.md` | adapters |
| `.framework/lock.json` | version, tools and hashes of managed files |

Codex loads the root `AGENTS.md` directly. The other tool adapters direct agents to that file. `keel-check adapters` and `keel status` flag missing pointers and additional adapter instructions. On upgrade, `keel sync` replaces intact generated adapters. If it reports local instructions, move them into `AGENTS.md` and restore the pointer shown by `keel status`.

Fill in the project section in `AGENTS.md` and set your team in `CODEOWNERS`. The [directory map](../standards/profiles/ts-fullstack/structure.md) lists the profile folders created by `keel init` with one-line READMEs. The installer merges the quality scripts into an existing `package.json`, reports conflicts and keeps the existing values. It does not add `type` or `private` to a manifest that leaves them out, so a CommonJS or published package stays as it is, and it does not add a dependency that the manifest already declares in another section. Configure your test, API and migration scripts for the chosen runtime. `keel status` reports missing folders as errors and unexpected layers as warnings.

## 3. Claude Code plugins
`keel init --tools claude` enables the `keel` and `keel-guard` plugins from the `keel` marketplace in
`.claude/settings.json`, and Claude Code offers to install them after you trust the folder. To install them by hand:
```
claude plugin marketplace add simocontini/Keel
claude plugin install keel@keel --scope project
```
The `keel` plugin includes shared skills and enables `keel-guard`. At session start it reminds Claude to use `small-change` for small, low-risk changes and `guided-change` for the others. Explicit commands remain optional. Use `/keel-plan` to stop at a proposal, `/keel-build` to resume an agreed plan and `/keel-help` for the full list. See [modes and verification](methodology/workflow.en.md#guided-changes).

**Verified plans.** The first approved change to a bootstrapped feature records a complete revision before code. After updating the package and running `pnpm exec keel sync`, compare your owned `AGENTS.md`, feature template and PR template with the package templates. Merge the changes manually, keeping local edits. See [verified plans](methodology/workflow.en.md#verified-plans).

**Upgrading from 0.5.** Update the dependency to the current tag and its approval entry, install and inspect `pnpm exec keel sync --dry-run` before `pnpm exec keel sync`. For an official HTTPS Git dependency pinned to a full SHA, the installer sets the marketplace to the same revision. Update the plugin and restart the session. Projects retain their own `AGENTS.md`. Bring over “Change requests in an initialized project” from [templates/AGENTS.md](../templates/AGENTS.md) and reconcile the updated feature and PR templates with local customizations.

`keel-guard` hooks: lint every edited file (errors go back to Claude), deny `eslint-disable`/`@ts-ignore`, skipped tests,
`--no-verify`, schema push, `curl | sh`, `gh pr ready`, approval and merge of a PR, writes to `.env`/keys (from the shell too)
and edits to managed files; ask before adding dependencies, force pushes, changes to gate configuration (from the shell too) and
recursive deletes of anything but generated or temporary folders. This is an aid, not a barrier: it reads the command text, so a
script, a variable or an interpreter can get past it, and it works only in Claude Code. The CI gates apply to every tool.

## 4. First run on an existing codebase
```
pnpm exec keel-check dependencies --init     # approve current dependencies as baseline
pnpm exec keel-check all --base origin/main
pnpm run lint
```
Lint errors on legacy code: do **not** disable rules. Fix them (skill `refactor-complexity`) or add a
path-scoped exception in `eslint.config.mjs` backed by an ADR with an expiry date.

## 5. Upgrade
On a branch:
```
pnpm add -Dw "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#vX.Y.Z"
pnpm exec keel sync
```
Leave out `w` when the project has no `pnpm-workspace.yaml`.

`keel sync` rewrites the managed files (rules, skills, tool adapters) and leaves yours alone. Then it lists, for every release you skip, what is left to do by hand:
- the approval of the new version in `.framework/approved-dependencies.json` (DEP-1);
- the migration steps, with the optional ones at the end;
- your files that have a newer template, such as `AGENTS.md`;
- the commands for the Claude Code plugins (before Claude Code 2.1.281, add `--scope` with the scope you installed them in: `user`, `project` or `local`).

Follow the list from the top, or give it to your agent. To read it again run `pnpm exec keel sync --dry-run --from <previous version>`. Finish with `pnpm exec keel status` and the checks, then open the pull request.

The names you can rely on across releases are in [What stays stable](stability.en.md).

For a security fix in an already copied blueprint, install the new version into
a temporary project with the same blueprint. Compare the affected files, port
the fix into your project with its regression test, and run the relevant checks.
Preserve existing application customizations and keep applied database migrations
immutable (DB-1).

## 6. Protect main
The checks block a merge only when the GitHub rules of `main` require them. Choose who decides on a pull request in `.framework/config.json`:

| `workflow.review` | Who decides | Rules on `main` |
|---|---|---|
| `solo` (default) | You read the pull request and merge it | Pull request and green checks. No formal approval, because GitHub does not let you approve your own pull request |
| `team` | Another person approves it | As above, plus one approval, code owner review and a new approval after each new commit |

```
pnpm exec keel protect            # shows what is missing and the rules to apply, changes nothing
pnpm exec keel protect --yes      # applies them with your GitHub CLI login
pnpm exec keel status --remote    # verifies them later
```
Run it after merging the pull request that changes the mode: the setting of `main` applies. The command requires the jobs that run the commands in `ci.requiredCommands`, and `Keel gates` once its workflow is on `main`. It needs administrator rights on the repository. Checks you add to its ruleset are kept.

- On the free plan GitHub protects branches in public repositories only. In a private one the checks warn but cannot block a merge, and the command says so.
- An agent that uses your GitHub login looks like you to GitHub. In `solo` mode nothing on GitHub stops it from merging: that stays an instruction, which the `keel-guard` plugin enforces in Claude Code. For a stronger separation give the agent its own GitHub account and choose `team`: you then approve its pull requests.

## 7. Blueprints (optional starting points)
```
pnpm exec keel blueprints                                  # list
pnpm exec keel init --blueprints devcontainer,ci-contract-db
pnpm install --no-frozen-lockfile
pnpm exec keel add iac-adr                                 # on an installed project
```

| Blueprint | Creates | Rules |
|---|---|---|
| `devcontainer` | `.devcontainer/` (Node 22 + pnpm, PostgreSQL 16 via Compose, and the PostgreSQL client), `.env.example` | INF-1 |
| `ci-contract-db` | `.github/workflows/contract-and-db.yml` validates OpenAPI response examples, checks generated code, applies migrations, and requires zero pending files on the second run | API-2, DB-4 |
| `mutation-testing` | `.github/workflows/mutation.yml` runs `keel mutation` on pull requests without blocking them, and Stryker as a development dependency | TST-15 |
| `iac-adr` | `docs/adr/0001-production-platform.md` (decision checklist), `infra/README.md` | INF-2..INF-9 |
| `web-vite-shadcn` | `apps/web`: React, Vite, React Router, Tailwind v4, shadcn/ui primitives in `shared/ui/primitives`, Keel tokens and brand overrides, Vitest with LCOV at the root. Applied by `keel bootstrap`. | UI-1, UI-2, ARC-5, TST-1 |
| `keel-admin-ui` | The default design system: 30 components in `apps/web/src/shared/ui` (AppShell, DataTable, Dialog, Drawer, FormField, Toast and the rest) with tests, and the reference in `docs/design-system`. Applied by `keel bootstrap --design keel-admin-ui`. | UI-1, UI-2, ARC-5 |

Blueprint files belong to the project. Apply them with `init` or `add`. On
`add`, `--force` applies only to the requested blueprints. Existing files are
kept during normal installation. Choose an IaC tool and provider in the ADR.

After installing, regenerate and commit `pnpm-lock.yaml` before using `--frozen-lockfile`. The old `ts-fullstack-skeleton` blueprint name remains available as a compatibility alias for the default directory layout. The [Notes reference](../examples/notes/README.md) lives in the framework source and is used explicitly by CI. The installer does not copy it. Existing projects keep their copied code, which is treated as their own product code. To create missing layout folders in an existing project, rerun `keel init` with the original tool and gate selections shown by `keel status` and review the diff.

When using `ci-contract-db`, add `pnpm run codegen --check`, `pnpm run db:migrate`,
and `pnpm run db:migrate --expect-no-pending` to `ci.requiredCommands` so policy
validation requires all three. Keep required commands in dedicated CI steps
for pull requests that target the configured base branch.

## 8. Design and verify the API

1. Write the feature spec, then declare its HTTP operations in `packages/api-spec/openapi.yaml`. Follow the [API standard](../standards/core/10-api-contracts.md) for versioned paths, auth, pagination, status codes, idempotency and Problem Details.
2. Run `pnpm exec keel codegen` before writing implementation or tests. Commit the generated TypeScript declarations, executable validators and fetch client in `packages/contracts/src/generated`. Declare `ajv` and `ajv-formats` as runtime dependencies of the contracts workspace when it imports generated validator helpers, and record their dependency approvals.
3. At integration test time, emit `.framework/routes.json` from the actual registered handlers. The file follows `{ "routes": [{ "method": "GET", "path": "/api/v1/notes/{id}", "operationId": "getNote" }] }`. Use `writeRouteManifest(cwd, routes)` from `@keel/ai-framework/api` or produce the same format in your adapter. Add the file to `.gitignore` and run the test before the framework gate.
4. Instantiate the generated client inside `apps/web/src/shared/api`. Feature hooks call that entry point. The client checks the response status, content type and body, including documented errors.

Run `pnpm exec keel codegen --check` to check freshness or `pnpm exec keel check api --base origin/main` to check freshness, validate the contract and examples, compare registered routes and enforce the version bump for breaking changes. The distributed workflow installs the pinned comparison binary with SHA-256 verification. For local API checks, place oasdiff 1.42.0 on PATH or set `FRAMEWORK_OASDIFF` to the verified binary. When upgrading an existing CI workflow, copy the new install step and place `keel-check all` after tests so they can write the inventory. [oasdiff releases](https://github.com/oasdiff/oasdiff/releases/tag/v1.42.0)

The built-in profile uses a single OpenAPI 3.1 file with internal references, JSON bodies, and scalar path, query and header parameters. Record any other media type, schema layout or serialization requirement in an ADR before extending the project profile.

## 9. Verify tests on changed files

Run your project test suite with LCOV output and then run `pnpm exec keel check tests --base origin/main`. The gate covers committed production changes in services, domain, routes, repositories and features. It requires a changed test with the same file stem, colocated or under a test directory, or one matched by a configured suite mapping. Every qualifying file must meet the configured line coverage across its executable lines.

The default report is `coverage/lcov.info` and the default minimum is 80%. Set `tests.coverageReport`, `tests.minLineCoverage` and any `tests.mappings` in `.framework/config.json`. A mapping is an object such as `{ "source": "apps/api/src/routes/note-*.ts", "tests": ["apps/api/src/routes/notes-http.test.ts"] }`. Generate the coverage and route inventory during CI tests, keep coverage artifacts out of Git and run the framework gates afterwards.

For an exceptional case, record a `TST-12` exception and put the evidence in the PR body. All other checks still run. See the [testing standard](../standards/core/05-testing.md).

### Results of the tests
`keel-check evidence` reads JSON reports of Vitest, Jest or Playwright from `coverage/test-results/` (`tests.resultsDir`). New products write one. In an existing project:

1. Make each runner write its report there, one file per workspace. In Vitest: `reporters: ["default", ["json", { outputFile: "../../coverage/test-results/web.json" }]]`. In Playwright: `reporter: [["list"], ["json", { outputFile: "../../coverage/test-results/e2e.json" }]]`, and run it before the gates.
2. Set `"requireResults": true` under `tests` in `.framework/config.json`.
3. Remove the `pass` rows from the Evidence section of the plans you change: the report states the result.

A report comes from code of the pull request, so it stops a hurried agent, not one that forges it. A passing test can also expect the wrong value: compare the three columns in the summary of the CI run.

### Do the tests notice a mistake? (optional)
Line coverage says that a test ran the code, not that it checks it. `keel mutation` alters the calculations changed by a pull request, for example `>=` into `>`, and reports each alteration that no test notices. It uses Stryker and supports workspaces with Vitest.

```
pnpm exec keel add mutation-testing      # a separate CI workflow and two development dependencies
pnpm install --no-frozen-lockfile        # then approve @stryker-mutator/core and @stryker-mutator/vitest-runner (DEP-1)
pnpm exec keel mutation --base origin/main
```
It looks only at changed lines in `domain/`, `services/` and the `.ts` files of `features/` (`mutation.sourceGlobs`), stops after 10 minutes (`mutation.timeoutMinutes`) and never blocks. Some alterations do not change the behaviour: ignore those.

### Exceptions
When a rule cannot apply to some files for a while, add an entry to `.framework/exceptions.json` (create the file the first time):

```json
{
  "exceptions": [
    {
      "rule": "TST-12",
      "paths": ["apps/api/src/services/legacy/**"],
      "reason": "Moved from the old repository; tests arrive with issue 42",
      "approvedBy": "@your-name",
      "date": "2027-01-10",
      "expires": "2027-02-10"
    }
  ]
}
```

- `rule` accepts `DOC-1` (documentation), `DOC-3` (feature spec) and `TST-12` (tests and coverage).
- `paths` starts with a folder or file name, so an entry cannot cover the whole project.
- `expires` is at most 90 days after `date`. An expired entry fails `keel-check exceptions` until you remove or renew it.
- The checks list the entries in force and warn about each one a pull request uses. `approvedBy` is a statement: the real approval is the merge, or the code owner's review in a team.

`Docs-Impact`, `Spec-Impact` and `Tests-Waiver` still work until 1.0 with a warning. A known fake secret keeps its `keel-allow-secret: <reason>` marker, which covers one line only; the check shows each new one to the reviewer.

## 10. Review the recommended skill sets

On first opening a project, read the [recommended skills guide](methodology/recommended-skills.en.md). When any of these skill sets is not found in project files, `keel status` prints one notice line (`i`) that lists them; Keel works without them. Check host-level plugins and ask before installing anything. Keel governs the feature workflow.

The [manual Replit rehearsal](replit-rehearsal.en.md) shows the complete feature workflow and its expected results. The [MVP rehearsal](mvp-rehearsal.en.md) checks that any coding agent starts a product from the starter with the same questions, folders and gates.

## Gates reference
| Command | Blocks when |
|---|---|
| `keel check tests` | a changed production file lacks a corresponding test or required line coverage |
| `keel check api` | contract, examples, generated files, route inventory or version compatibility fail |
| `keel-check adapters` | managed framework files are missing, edited locally or from another version |
| `keel-check ci-policy` | workflow security settings are invalid or a required command is missing, conditional, or allowed to fail |
| `keel-check dependencies` | a dependency is added or its declaration changes without the matching approval (`--verify-registry` checks registry-backed packages on npm) |
| `keel-check docs` | source changed without docs and without a `DOC-1` exception |
| `keel-check eslint-disables` | an inline directive disables all rules or a preset rule, or lacks a specific reason for an external rule; an `eslint.config` file exists below the root and `lint.nestedConfigs` in `.framework/config.json` does not allow it |
| `keel-check evidence` | a test named by a plan failed, was skipped or did not run, or the required test report is missing |
| `keel-check exceptions` | an entry of `.framework/exceptions.json` is incomplete, covers the whole project or has expired |
| `keel-check gate-changes` | a script behind a required command cannot fail, such as `"lint": "true"` or `eslint . \|\| true`; changes to scripts, workflows, tool configurations and `.framework/` appear as warnings for the reviewer |
| `keel-check project` | `.framework/project.json` exists but does not follow the schema or points to missing files |
| `keel-check specs` | missing or late feature spec, incomplete [verified plan](methodology/workflow.en.md#verified-plans), missing test, stale proof, undeclared file or silent revision |
| `keel-check rule-ids` | code or documentation cites a framework rule ID that is missing from the core standards |
| `keel-check secrets` | added lines look like credentials, or key/env files are committed (`--all` scans the whole repo) |
| `eslint` | complexity, size, naming, layer boundaries, missing JSDoc, unsafe constructs |

For a changed dependency declaration, include its exact `name`, `section` and
`spec` in the approval alongside the reason, approver, and date. The CI
workflow also runs `pnpm audit --prod --audit-level high` (SEC-15).
