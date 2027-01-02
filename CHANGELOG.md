# Changelog

All notable changes to this framework. Format: Keep a Changelog; versioning: SemVer
(rule IDs, config keys and CLI flags are the public API).

## [Unreleased]

## [0.10.0] - 2027-01-02

### Added
- After an upgrade `keel sync` lists what is left to do by hand: the approval of the new version, the migration steps of every release in between, your files that have a newer template and the plugin commands. `keel sync --dry-run --from <version>` shows the list again (ADR-0024).
- [What stays stable](docs/stability.en.md) lists the commands, checks, settings and files you can rely on, and what a release may change.
- `keel status` looks for problems around the project and prints what to do under each one: old Node.js, a pnpm other than the one the project pins, direct dependencies that their authors no longer maintain, a Keel version nobody approved, and texts left from the starter. These warnings do not change the exit code. Migration (optional): run `keel status` and follow it.
- `keel bootstrap` writes a README for the product in place of the starter's.

### Changed
- Every message of `keel status` and `keel-check adapters` names the command or the file that solves it.
- `web-vite-shadcn` installs `tw-animate-css` 1.5.0, because earlier versions are no longer maintained. Migration: in an existing web app run `pnpm --filter <web app> add tw-animate-css@1.5.0` and update its approval entry.

### Fixed
- `keel status` and `keel-check adapters` no longer fail for a project-owned file added to Keel after the project was created. `keel sync` names it instead.
- The upgrade guide gives a command that works in a workspace (`pnpm add -Dw`).

## [0.9.0] - 2027-01-01

### Added
- Short path for small changes: the new skill `small-change` shows the change, waits for a yes, writes the test first and needs no spec or plan. `keel-check` derives the class from the diff, so a large or sensitive change cannot use it. Changes to comments or visible text need no new test (ADR-0022). Migration: none. Set `shortPath.enabled` to `false` in `.framework/config.json` to keep a spec for every feature change.
- Every skill description says when not to use it and which skill to use instead.

### Changed
- The skills of the full path state each rule once and keep rare cases in `references/`, read only when needed. A complete feature now loads about 4,800 words instead of 7,100 (ADR-0023). Migration (optional): `AGENTS.md` belongs to the project: to shorten it and send small changes to the short path, copy the section "Change requests in an initialized project" from `node_modules/@keel/ai-framework/templates/AGENTS.md`.
- Agents make a change to visible text or comments without asking first when the request says exactly what to change, except in `assisted` mode. They ask a missing question together with a proposal, settle small details without stopping and record them in the spec.
- `Docs-Impact`, `Spec-Impact` and `Tests-Waiver` end with 1.0 instead of 0.9. Test reports become mandatory with 1.0 instead of 0.9.


## [0.8.0] - 2027-01-01

### Added
- `keel mutation` alters the calculations a branch changed and reports each alteration that no test notices. It is optional and never blocks. Migration (optional): run `keel add mutation-testing` to get the workflow and the dependencies (ADR-0021).
- `keel-check evidence` proves each plan with the JSON report of its tests (Vitest, Jest or Playwright). It blocks a named test that failed, was skipped or did not run, and shows criterion, expected value and assertions side by side in the summary of the CI run. With `tests.requireResults` the hand-written `pass` rows are no longer needed (ADR-0020). Migration (optional): nothing changes until a project writes reports, apart from a warning. To adopt them follow "Results of the tests" in the getting started guide. Keel 1.0 will require them.
- Register of exceptions, `.framework/exceptions.json`, for DOC-1, DOC-3 and TST-12. Each entry names files, reason, approver and an expiry within 90 days. `keel-check exceptions` rejects incomplete or expired entries, and the other checks warn about each one a pull request uses (ADR-0019). Migration (optional): upgrade first, then record exceptions in a later pull request, because the protected gates of the previous version do not know the register.

### Security
- `keel-check secrets` shows the reviewer each new line marked with `keel-allow-secret`.

### Fixed
- `keel new` installs the dependencies on Windows too, where pnpm is a batch file.

### Deprecated
- `Docs-Impact`, `Spec-Impact` and `Tests-Waiver` work during 0.8 with a warning and end with 1.0 (first announced for 0.9). Anyone could write them, they covered the whole pull request and left no expiry.

## [0.7.0] - 2027-01-01

### Added
- Review mode `workflow.review`: with `solo` (default) the developer reads and merges the pull request, with `team` another person approves it. `keel bootstrap --review` records the answer. `keel protect` shows the GitHub rules `main` needs and applies them with `--yes`; `keel status --remote` verifies them (ADR-0017). Migration (optional): add `"review": "team"` to `workflow` if you work in a team, merge the upgrade, then run `keel protect`.
- The `specs` check shows the plan revision and warns about revisions added after the first code commit. The pull request template starts with four points to check before merging.
- Agent benchmark in `bench/`: one command runs a real agent on the same task without a framework, with the Replit Agent Skills or with Keel, within a spending limit, and measures the result with hidden tests. It is not part of the installed package.
- ESLint rule `keel/test-assertions` (TST-15): a test fails the lint when it has no assertion, when an `expect` has no matcher, or when an assertion compares only constants, such as `expect(true).toBe(true)`. It covers Vitest, Jest, Playwright and `node:test`, table tests included. Migration: after the upgrade run the lint. Add an assertion to each test it reports, or rename an imported helper such as `checkRow` to `expectRow`.

### Security
- A pull request can no longer switch off its own verification without being blocked or reported (ADR-0016). Three parts work together:
  - `keel-check gate-changes` rejects a required script that cannot fail, such as `"lint": "true"`, and lists every changed gate file as a warning on the pull request.
  - `keel-check ci-policy` rejects a `FRAMEWORK_BASE_REF` other than the one GitHub provides, and custom shells. A base set to `HEAD` hid every change from the gates.
  - The new workflow `keel-gates.yml` runs `keel-check guard` from the default branch and reports the status `Keel gates` on the pull request. It reads the pull request without installing or running its code.

  Migration: run `keel sync`, which adds `.github/workflows/keel-gates.yml`, and merge it. From the next pull request, make the status `Keel gates` required in the rules of `main`. The workflow that runs the required commands must keep the name `CI`.
- `keel-check eslint-disables` rejects an `eslint.config` file below the root. ESLint 10 uses the configuration closest to each file, so an empty one in a feature folder would switch the preset off there. Migration: move the settings of a nested configuration to the root file, under `files`. To keep one, list its path in `lint.nestedConfigs` in `.framework/config.json`; like every gate setting, it applies after its own merge (ADR-0015).

### Changed
- `keel-guard` also covers the shell: it denies `gh pr ready` and writes to `.env` or key files, and asks before changes to gate files and recursive deletes outside generated or temporary folders. Edits to `tsconfig`, Vite, Vitest and Playwright configurations, `.npmrc` and pnpm settings now ask too. It is an aid, not a barrier. Migration: none beyond the update of the plugin.
- ESLint 10 is the version Keel installs and tests with, because ESLint 9 is no longer maintained. Projects on ESLint 9.30 or later still work during 0.7. Migration: run `pnpm add -Dw eslint@^10.17.0` (without `w` when the project has no `pnpm-workspace.yaml`), update its approval entry, check that any other ESLint plugin supports version 10, then run the lint.
- `keel/cognitive-complexity` (CPX-1) and `keel/no-identical-functions` (CPX-8) replace the two rules of `eslint-plugin-sonarjs`, which is no longer a dependency. The licence file shipped with that plugin excludes uses that Keel needs, such as passing lint results to an AI agent. The complexity standard now defines how the score is counted. Migration: in `eslint.config.mjs` rename exceptions from `sonarjs/…` to `keel/…`. A function close to the limit can score a point more or less than before.
- GIT-1 no longer requires a formal approval from a developer who works alone, because GitHub does not allow one on your own pull request.

## [0.6.1] - 2026-12-30

### Security
- The checks and `keel workflow` read `.framework/config.json` at the merge base with the target branch, so a pull request can no longer switch off its own gates or raise its own autonomy. A settings change takes effect after its merge, and the CLI says so. Migration: put a new `tests.mappings` entry in a pull request of its own before the code that needs it (ADR-0012).

### Added
- MIT licence for the framework and its Claude Code plugins. `keel init` and `keel sync` install it as `.framework/LICENSE`; the product keeps its own licence. The shadcn/ui primitives now carry their MIT notice.

### Fixed
- A product created from the starter kept `@simocontini` as the code owner of its checks, dependencies and migrations. `keel bootstrap --owner <@user|@org/team>` writes the product's owner in `.github/CODEOWNERS` and records it in `.framework/project.json`; without the option it writes a placeholder. `keel status` reports a placeholder or a leftover starter owner. Migration: run `keel status` in existing products and replace the handle it names.
- The READMEs and the getting started guides install the current release instead of v0.5.0. Version 0.6.0 has its changelog section and release notes. A test keeps versions, notes and install commands in step.
- The READMEs no longer say that every MUST has a blocking gate. They state how many core rules are automatic, automatic in part or left to people, and a test compares the numbers with the standards.

## [0.6.0] - 2026-12-29

### Added
- Agents present the complete plan before approval and keep tasks, test names, expected outcomes and evidence in the same versioned feature spec. The specs check blocks uncovered criteria, unfinished work, stale results, undeclared files and changes without a new revision. See the [migration guide](docs/methodology/workflow.en.md#verified-plans) before changing an existing feature.
- Guided changes in plain language, with a read-only proposal, approval before implementation by default, test-first execution and one draft PR or local handoff. Claude Code adds `/keel-plan`, `/keel-build`, `/keel-research`, `/keel-design`, `/keel-verify` and `/keel-review`. Selected Replit techniques are adapted under MIT in the shared skills.
- `keel workflow` reports assisted, balanced or autonomous policy. `keel workflow ready` runs declared checks and Keel gates on one clean revision. Optional runtime evidence and preview reporting work with existing project tools. Production remains a human decision.
- For an official HTTPS dependency pinned to a full Keel commit, the installer aligns the Claude marketplace with that revision. See the [upgrade guide](docs/getting-started.en.md#3-claude-code-plugins) for project-owned files.

### Fixed
- Keel Admin UI: `IconButton` and `Button` can open a `Menu`; they now pass the other button attributes and the ref to the element, also when `Button` is a link.
- Keel Admin UI, keyboard and focus: the theme in `ProfileMenu` is reachable with the arrows, `SegmentedControl` has one tab stop and moves with arrows, Home and End, `Dialog` and `Drawer` give the focus back to the element that opened them, `Drawer` starts from its first field that takes the focus and closes at the first Esc, `BulkActionBar` keeps the focus when it asks for confirmation, and a `Toast` stays while the pointer or the focus is on it.
- Keel Admin UI, state: a loading `Button` does not submit its form or follow its link, `Checkbox` keeps the mixed state its parent asks for, `DataTable` keeps the pagination on an empty later page, and `Topbar` shows notifications only with `onOpenNotifications`.
- Keel Admin UI, semantics: required fields have `aria-required`, `Switch` is described by its description, `Tabs` uses only `aria-current`, and `ContextSwitcher` lists buttons instead of an incomplete listbox.
- Placeholder text reaches 4.5:1 on field backgrounds in both themes (`--text-placeholder`), and the token reference no longer suggests `--on-primary` on `--bulk-bg`.
- `web-vite-shadcn`: Vite resolves the `@/` alias declared in `components.json`, also in a folder whose path has spaces.

  Migration: existing projects own their copy of these files. Copy the changed components, `return-focus.ts` and `interactions.test.tsx` from the blueprints, or ask your agent to do it.
- A bootstrap with `--design custom` records `design.tokensPending: true` in `.framework/project.json` until the agent has mapped the supplied tokens onto the web app. `keel status` reports the pending mapping, and `bootstrap-mvp`, `/keel-new` and `/keel-feature` resume it instead of treating the product as ready. The mapping commit sets the field to `false`.
- `keel bootstrap --force` rewrites `apps/web/src/shared/ui/brand.css` only while it still matches what the previous accent generated. A file edited by hand or holding mapped custom tokens is kept and reported as `kept (edited)`.

## [0.5.0] - 2026-12-12

### Added
- Claude Code plugin `keel` in the `keel` marketplace (ADR-0010), for people new to Keel: install it with `/plugin marketplace add simocontini/Keel` and `/plugin install keel@keel`, then run `/keel-new` in an empty folder. Five commands that run only when the user types them: `/keel-new` checks Node.js, pnpm and Git and runs `keel new` and `bootstrap-mvp` (or offers `adopt-keel` for existing code), `/keel-feature` goes from spec to tests and code, `/keel-fix` finds the root cause and adds a regression test, `/keel-done` runs every check, reviews and opens the PR, `/keel-help` says where the project is and which command is next. The plugin also carries every Keel skill, copied from `skills/` with `pnpm run sync:plugin-skills` and checked by a test, and a `SessionStart` hook that suggests the next command in an empty folder, a starter that is not bootstrapped or a Keel project. It depends on `keel-guard`, which installs with it. The READMEs open with a "Start here" / "Inizia qui" section on this path.
- Six workflow skills that all work on the one feature spec in `docs/features/<feature>.md`:
  - `write-spec` turns a vague request into the spec with numbered, testable acceptance criteria, asking one targeted question at a time (adapted from Superpowers `brainstorming`, MIT; question ideas from Spec Kit `/clarify`);
  - `plan-work` writes small, ordered steps linked to the criteria in the spec's new `## Plan` section, never in a separate file (adapted from Superpowers `writing-plans`, MIT);
  - `verify-done` runs the gates fresh and maps every criterion to a passing test before any "done" claim (adapted from Superpowers `verification-before-completion`, MIT);
  - `review-change` reviews the diff against the spec and the core standards before the PR, calling `security-review` for class M and L changes;
  - `adopt-keel` installs Keel in an existing codebase, maps its architecture into `docs/architecture.md` and `AGENTS.md`, sets the dependency baseline and lists the gaps without rewriting code (ideas from BMad Method `document-project`, MIT);
  - `update-dependency` upgrades one package at a time with the changelog read, the approval entry updated and the checks run between updates (DEP-1, DEP-5).
  `AGENTS.md`, the existing skills, the workflow and getting started guides and the TST and DEP standards call them, and the skill test checks every caller. Adapted skills carry the upstream licence in `NOTICE.md`.

### Changed
- `keel bootstrap` shows the product name, not the package name, in the web app's page title and home heading, and starts the product's own `CHANGELOG.md` instead of keeping the starter's history.
- `keel status` reports the optional skill sets it does not find (Spec Kit, Superpowers, BMad) in one notice line marked `i`, which says Keel works without them, instead of three warnings.
- `bootstrap-mvp` guides the GitHub step for people new to it: with a signed-in `gh` it proposes `gh repo create` and asks before running it, otherwise it gives the steps on github.com; the user can also stay local and push later.
- Projects kept local without GitHub can continue: `bootstrap-mvp` brings the bootstrap onto local `main`, `/keel-feature` and `/keel-done` use local `main` when `origin/main` does not exist, and `/keel-done` merges locally only after the user has reviewed the change and asked for it.
- `.claude/settings.json` pins the `keel` marketplace to the release tag of the installed framework (`ref: v<version>`), so the plugin skills match the vendored rules; `keel sync` updates the tag. Package, marketplace and both plugins are at 0.5.0.
- Claude Code takes the Keel skills from the `keel` plugin: `keel init` and `keel sync` no longer write `.claude/skills/`, and `.claude/settings.json` enables `keel@keel` next to `keel-guard@keel`. `keel sync` removes the `.claude/skills/` files an earlier version installed while they still match `.framework/lock.json`, with their empty folders, and reports edited ones as conflicts to move by hand. It never touches a lock entry that is absolute, contains `..` or resolves outside the project through a symbolic link. `keel status` still looks in `.claude/skills/` for Claude Code's own copies of the recommended external skills. Codex, Cursor, Copilot and Replit keep `.agents/skills/`. DOC-9 no longer lists `.claude/skills`, and `templates/AGENTS.md` points Claude Code to `/keel-new` for the bootstrap. Migration: run `pnpm exec keel sync`, commit the result, and install the plugin when Claude Code offers it.
- The spec template numbers the acceptance criteria, so plans and tests can refer to them, and adds an optional `## Plan` section.
- The `adopt-keel` skill no longer asks to remove an added `"type": "module"`, `"private": true` or duplicate `devDependencies` entry after `keel init`, which now leaves them out itself. The workflow and getting started guides say that a spec which already had acceptance criteria at the merge base can be edited after the code, as `keel-check specs` now accepts.

### Fixed
- Skill fixes from the review of the plugin PR: `bootstrap-mvp` says that `--design custom` only records the source and has the agent map the supplied tokens onto the web app's token files in a separate commit; `debug-systematically` checks generated code with `keel codegen --check`, which does not rewrite files; `new-endpoint` separates the success schema from the problem responses (API-4); `new-feature` runs `plan-work` before a schema change so the migration becomes a plan step, and says that a spec with acceptance criteria at the merge base can be edited after the code; `new-migration` uses the project's own read-only status command instead of assuming `db:status`; `plan-work` keeps an endpoint's tests in that endpoint's step; `update-docs` uses the PR target or `baseRef` and commits the docs before running the docs check and asks for a base when it would equal `HEAD`. `new-endpoint` allows an empty `204` success, and the endpoint and plan steps require only the tests for added or changed behaviour to fail first. `bootstrap-mvp` creates the bootstrap branch before the custom-design token commit. The upgrade guide refreshes the Claude Code plugins from a terminal after `keel sync`, then reloads them. `tdd` accepts a test that deliberately covers kept behaviour and passes at once; `new-endpoint` asks for no example on an empty `204`; `update-docs` honours `FRAMEWORK_BASE_REF`. The v0.4 roadmap entry links to its own release notes again.
- `keel init` no longer changes an existing project's choices when it merges `package.json`: it does not add `"type": "module"` (which broke CommonJS `.js` files) or `"private": true` (which stopped a published package from publishing) to a manifest that leaves them out, and it does not add `eslint` or `typescript` to `devDependencies` when the project already declares them in `dependencies`, `optionalDependencies` or `peerDependencies`. A dependency the project already declares in the same section is still compared, so a differing version is reported. Other missing fields are still filled in and differing values are still reported as conflicts.
- `keel-check specs` no longer rejects an edit made after the code to a spec that already had acceptance criteria at the base: that spec came before the branch's code. The base version is read at the merge base with `HEAD`, so a spec added later on the target branch does not count. A spec added on the branch, or one that had no criteria at the base, must still be committed before or with the first code change (DOC-3).

### Changed (breaking)
- Renamed from 86k to Keel: the package is `@keel/ai-framework`, the commands are `keel` and `keel-check`, the ESLint rules are `keel/*`, the Claude Code marketplace and plugin are `keel` and `keel-guard`, the default design system is `keel-admin-ui`, the OpenAPI extension is `x-keel-idempotent`, the secret allow marker is `keel-allow-secret`, the Cursor rule file is `keel-framework.mdc` and the starter package is `keel-starter`. There are no aliases for the old names.
  Migration for an existing project: point the dependency at `"@keel/ai-framework": "git+https://github.com/simocontini/Keel.git#<commit>"` and update its approval entry; replace `86k` with `keel` in `package.json` scripts, CI workflows, `eslint.config.mjs` imports and rule names, and `eslint-disable` comments; set `"designSystem": "keel-admin-ui"` in `.framework/project.json` if it was `86k-admin-ui`; rename `x-86k-idempotent` in OpenAPI files and run `pnpm exec keel codegen`; then run `pnpm exec keel sync` and delete `.cursor/rules/86k-framework.mdc` and the `86k-guard@86k` entry in `.claude/settings.json` if they remain.

### Added
- Skills `tdd` and `debug-systematically`, adapted from the Superpowers `test-driven-development` and `systematic-debugging` skills (MIT, attribution in each skill's `NOTICE.md`). `tdd` turns each acceptance criterion in `docs/features/<feature>.md` into a test watched failing before any production code, with no separate plan or test list. `debug-systematically` finds the root cause before any fix, records missing behaviour in the spec and closes every bug with a failing regression test (TST-2, TST-7). `AGENTS.md`, `new-feature`, `new-endpoint`, `new-migration`, `refactor-complexity`, `bootstrap-mvp` and the workflow guides call them, and a test checks that every skill named in a skill or `AGENTS.md` exists. Superpowers moves from recommended to optional: `keel status` reports it as "Optional Superpowers", and the guides say not to use its brainstorming or planning skills for separate documents.
- `keel new [--ref <ref>] [--no-install]` copies the `Keel-starter` template into an empty folder, runs `pnpm install` and prints the next steps for the agent (follow `AGENTS.md` and the `bootstrap-mvp` skill). It refuses a folder that already holds a project and writes nothing in that case. A prompt can now start with `npx --yes --package github:simocontini/Keel keel new` instead of asking the agent to "use the template", which agents had read as reference material (DOC-12).
- The Replit adapter `replit.md` now says the repository is already the project: no separate or nested project or own scaffold, setup only by following `AGENTS.md`, including its bootstrap steps when it has them. `keel sync` upgrades the previous generated pointer.

### Changed
- The `bootstrap-mvp` skill installs and commits the bootstrap (lockfile included) on a branch before the Keel checks, which only see committed changes (`<base>...HEAD`), and creates a baseline commit first when the repository has none (for example after `keel new`). It uses `--base main` when `origin/main` does not resolve, and pushes `main` before the bootstrap branch when the remote is empty. It reruns the gates after each fix commit and renames a starting branch other than `main` (DOC-12).
- The repositories are renamed: the framework is `simocontini/Keel` and the starter template is `Keel-starter`. Install commands, the `package.json` template, the Claude Code marketplace source (`FRAMEWORK_REPO`), the guard plugin message and the guides use the new names. The starter's package name stays `keel-mvp-starter`, which `keel bootstrap` still recognises. GitHub redirects the old URLs.
- First open: the bootstrap instruction comes first in `AGENTS.md`, names the skill file, and says to ask every question, to work in the project root and not to copy components from the framework repository by hand. The `bootstrap-mvp` skill states the same ground rules and forbids prefilling the product name. An agent given only the starter URL had cloned it as reference, copied components from the framework and proposed a product name.
- The `bootstrap-mvp` skill asks the design system question on its own and before the brand questions, and never assumes the Keel Admin UI default: an agent had skipped it after reading the design system files.

### Added
- The starter's own template repository can keep CI green before the bootstrap. `keel-check project` accepts a missing `.framework/project.json` when `FRAMEWORK_TEMPLATE_REPOSITORY` is `true`, and `ci-policy` accepts that variable only as `${{ github.event.repository.is_template }}`, so products created from the template still need the file (DOC-12). `keel bootstrap` removes the starter's placeholder `test` script (`STARTER_TEST_SCRIPT`) so the web blueprint installs the real one.

### Changed
- The framework repository is public. The guides, README, release notes and the `package.json` template install it over HTTPS (`git+https://github.com/simocontini/keel-ai-framework.git#vX.Y.Z`); the deploy-key and SSH host-key setup for CI is gone. ADR-0003 carries a dated update. The `bootstrap-mvp` skill no longer points to private access when the install fails.

## [0.4.0] - 2026-12-08

[English release notes](docs/releases/v0.4.0.en.md) · [Note di rilascio in italiano](docs/releases/v0.4.0.it.md)

### Added
- `86k bootstrap` starts a product from the starter: it renames a project still named `86k-mvp-starter` after the product, installs the framework, applies the blueprints for the chosen design system and records product and design choices in `.framework/project.json` (DOC-12). The `bootstrap-mvp` skill asks the product and design questions and runs it. `86k status` warns while the file is missing.
- Blueprint `web-vite-shadcn` (ADR-0009): `apps/web` with React, Vite, React Router, Tailwind v4 and shadcn/ui primitives vendored from `shadcn@4.24.1`, themed by the 86k design tokens through a Tailwind bridge. `86k bootstrap` installs it, writes the brand overrides from `design.accent` and records the blueprint's exact dependencies as approvals.
- Blueprint `86k-admin-ui`, the default design system: 30 React components in `apps/web/src/shared/ui` built on the web app's Radix and Lucide dependencies, styled by the design system stylesheet on the 86k tokens, with IT/EN copy from the document language and tests. Its reference (README, tokens, component guides and previews) lands in `docs/design-system`. `86k bootstrap --design 86k-admin-ui` installs it and sets `<html lang>` from `design.locale`.
- `86k-check specs` enforces DOC-3: a change under `features/<name>/` needs `docs/features/<name>.md` with an "Acceptance criteria" list, committed before or with the first code change; `Spec-Impact: none - <reason>` waives it. `86k init` installs `docs/features/_template.md`, and the web app ships the spec of its starting page.
- UI-3 and the ESLint rule `86k/ui-tokens`: feature screens and app wiring use the shared components, with no raw form controls, literal colours, Tailwind palette colours or arbitrary values. CPX-8 (`sonarjs/no-identical-functions`) reports duplicated function bodies.
- Bilingual MVP rehearsal checklist for any coding agent, from the starter template to the first feature PR.
- Standard UI with UI-1 (primitives only inside `shared/ui`, enforced by ESLint) and UI-2 (tokens only).
- `86k-check project` validates `.framework/project.json`: schema, brand colour, locale and referenced design files. A missing file fails when `project.required` is true in `.framework/config.json`, as in the starter.
- Root and installed `AGENTS.md` route new products to the `86k-mvp-starter` template and the `bootstrap-mvp` skill. The getting-started guides describe the flow in both languages.
- Fresh consumer CI rehearses all eight AGENTS.md steps on a product-free install, including a failing assertion before implementation. The bilingual Replit checklist specifies the expected results.
- Bilingual guides document approved installation paths for GitHub Spec Kit, Superpowers and optional BMad Method. Status warns about absent project markers without installing external skills.
- `86k check tests` requires changed tests related to production changes and a configurable per-file LCOV threshold. The distributed workflow runs the test gate, and an exceptional waiver is read from the pull request body.
- `86k codegen` generates OpenAPI types, JSON validators and a validated fetch client. `86k check api` checks the contract and examples, generated output, runtime route parity and version compatibility.
- Root and installed `AGENTS.md` define the eight-step feature procedure. The adapter gate rejects extra instructions or missing pointers.
- `86k-check rule-ids` validates references to framework rules in code and documentation.
- A regression test keeps examples and documentation free of product-specific terms.
- The `consumer-smoke` CI job installs the packed checkout in an empty consumer, applies the TypeScript blueprint, and verifies the regenerated lockfile, typecheck, lint, test suite, OpenAPI examples, migrations, and framework gates.
- Added a framework-neutral Notes HTTP adapter with server-side session lookup, tenant and role checks, and an allowlisted write DTO.
- Added the `eslint-disables` gate and a production dependency audit in the distributed workflow.

### Changed
- NAM-3 accepts destructured booleans that keep their contract's names, such as React props (`disabled`, `open`, `asChild`).
- The Notes reference uses versioned paths, bounded cursor pagination and Problem Details. The distributed CI runs the API gate after the integration tests.
- Init creates the TypeScript profile directories with one-line READMEs, plus generic TypeScript tooling. Status reports missing and unexpected layers.
- Notes now lives in the repository-only example. The TypeScript blueprint name remains a compatibility alias, and layered ESLint boundaries use the documented paths.
- Claude Code, Replit, Cursor and Copilot adapters point to `AGENTS.md`. Codex reads it directly. Sync preserves locally edited adapter content and reports the conflict.
- The TypeScript reference feature demonstrates notes CRUD, generic tenant scoping, and a title rule shared by the frontend and backend.
- Blueprint manifests can mark reference files as removable. `86k sync` refreshes managed files without recreating example files. `86k add` applies project files only for the selected blueprints. The migration example exits successfully when the checkout has no migration files.
- The TypeScript skeleton adds missing root package scripts and settings, reports conflicting keys, and keeps the project's values even with `--force`.
- The installation guides use a pinned Git SSH dependency and explain private CI access, lockfile regeneration, and required human review and checks on `main`.
- Dependency approvals cover changes to declaration sections and version specs. CI policy requires runnable, blocking commands.
- The reference migration runner records checksums and checks for zero pending files. CI and the Dev Container explicitly provide the PostgreSQL client.

### Fixed
- The package, ESLint metadata, Claude Code guard and marketplace all report version `0.4.0`. ESLint reads its version from the package manifest.
- The reference client validates its JSON with generated schemas. The typed preset picks up the supplied TypeScript project, and the browser E2E command fails clearly until the project configures tests.

## [0.3.0] - 2026-12-07

### Added
- Blueprints (ADR-0005), installed with `86k init --blueprints a,b` or `86k add <name>`, listed by `86k blueprints`, recorded in `.framework/lock.json`:
  `devcontainer` (Node 22 + PostgreSQL 16), `ci-contract-db` (contract freshness and migrations twice on an empty database), `iac-adr` (production platform decision checklist and `infra/` rules), `ts-fullstack-skeleton` (monorepo with a reference feature across every layer and tests runnable with `node --test`).
- Standard INF-1..INF-9 (environments and infrastructure).
- `86k-guard` asks before `terraform|tofu apply|destroy`, `pulumi up|destroy`, `kubectl apply|delete|replace|patch` (INF-5).

### Changed
- Requires Node 22.18+ (TypeScript type stripping for the skeleton tests).
- README plugin install commands use the verified `/plugin marketplace add` + `/plugin install 86k-guard@86k`.

## [0.2.0] - 2026-12-07

### Added
- `86k init|sync|status` installer (ADR-0004): vendored rules in `.framework/`, skills in `.agents/skills/` and `.claude/skills/`, adapters for Claude Code, Codex, Replit, Cursor and Copilot, `.framework/lock.json` with hashes; `--tools`, `--profile`, `--no-gates`, `--force`, `--dry-run`.
- `86k-check adapters` gate (part of `all`): fails on missing, edited or stale managed files.
- Claude Code marketplace `86k` with the `86k-guard` plugin: lint-on-edit, deny rule bypasses / skipped tests / secret and managed-file writes / schema push / `curl | sh`, ask before new dependencies, force pushes and gate-config edits.
- Standard DOC-9 (managed framework files); templates `CHANGELOG.md` and `docs/glossary.md`.

### Changed
- Layer boundaries use `@typescript-eslint/no-restricted-imports` and accept **type-only** imports of API clients and data-access modules (HTTP/UI type imports stay forbidden); `86k/filename-case` accepts React hook files (`useNotesPage.ts`) and PascalCase component companions (`AppShell.test.ts`); `eqeqeq` accepts the `== null` idiom.
- `templates/AGENTS.md` points to the vendored `.framework/` paths and carries project name, profile and version placeholders.
- Getting-started guides (EN/IT) rewritten around the installer.

## [0.1.0] - 2026-12-07

### Added
- Standards with stable IDs: ARC, NAM, CPX, CMT, TST, DOC, SEC (incl. AI-agent rules), DEP, GIT, API, DB, ERR.
- Profile `ts-fullstack` with frontend and backend folder structures and layer tables.
- Methodology: state-machine workflow, task classes S/M/L, Definition of Done (EN + IT).
- Skills: new-feature, new-endpoint, new-migration, refactor-complexity, update-docs, security-review, write-adr.
- ESLint preset `createConfig()`: cognitive complexity ≤ 15, size limits, naming convention (boolean prefixes in typed mode), layer boundaries, custom rules `86k/filename-case` and `86k/require-doc-comment`.
- `86k-check` CLI with gates `ci-policy`, `dependencies` (approval file, `--init`, `--verify-registry`), `docs` (with `Docs-Impact` waiver), `secrets` (`--all`).
- Templates: AGENTS.md constitution, CLAUDE.md, CI workflow, PR template, CODEOWNERS, ADR template, `.framework/` config.
- ADR-0001 cross-tool standards, ADR-0002 blocking gates, ADR-0003 distribution and languages.
