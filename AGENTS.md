# AGENTS.md — Keel AI framework

## First open

- Check the host for the [recommended skills](docs/methodology/recommended-skills.en.md). Tell the user which tools are missing, provide the documented commands, and ask for approval. Install external skills only after explicit user approval. Follow Keel standards when instructions conflict. (DOC-5, SEC-A2)
- An existing codebase is adopted with the `adopt-keel` skill, which runs `keel init --dry-run` and asks for approval before `keel init` writes anything. In any other consumer project, run `keel init` from its root if the project layout is missing, then inspect `keel status`. This framework source repository already has its own layout. (ARC-7, DOC-9)
- To start a new product, do not build it in this repository. Create a repository from the `Keel-starter` template and open that one; its agent runs the `bootstrap-mvp` skill. See the [getting started guide](docs/getting-started.en.md). (DOC-12)

## Change requests in an initialized project

Start with the `guided-change` skill for every plain-language change request, feature, fix or refactor. Questions, research, planning and review alone stay read-only. Read the policy with `node bin/keel.mjs workflow`. Present the proposal in chat before changing any files or branches. Show the complete plan before approval. A summary alone is insufficient. Include the revision, scope, exclusions, paths, ordered tasks, risks, rollback and a named test, command and expected result for each criterion. Execute that revision. Stop for renewed consent on a material change. By default stop and wait for the user to approve that exact plan. An approval starts `execute-plan` and then `deliver-change` without another command. Respect stricter project or user limits. Only a human approves, merges and authorizes production.

## Required feature workflow

1. Write a short spec with numbered, testable acceptance criteria in `docs/features/<feature>.md` (`write-spec` skill). (DOC-3, TST-2) During execution, write the agreed plan in the spec's Plan section (`plan-work` skill), never in a separate file.
2. Define or update the OpenAPI contract in `packages/api-spec` before writing code. For a feature with no API impact, record the reason in the spec. (API-1, API-6, API-10, ARC-8)
3. Generate types, request and response validators, and the client from the contract. Verify freshness if the contract is unchanged. (API-2, GIT-8)
4. Write tests from the spec's acceptance criteria and see them fail for the new behaviour (`tdd` skill). Cover domain, services, HTTP and UI for the layers the feature touches. (TST-1, TST-2, TST-4, TST-5, TST-13)
5. Implement by layer using the profile's directory and dependency map. Keep domain functions pure, routes thin, I/O in repositories and UI components driven by props. (ARC-1, ARC-2, ARC-3, ARC-4, ARC-5, ARC-6)
6. Run lint, typecheck, tests and all Keel checks fresh, and map each acceptance criterion to a passing test before saying the work is done (`verify-done` skill). Find the root cause of any failure before fixing it (`debug-systematically` skill). Resolve failures before opening the PR. (TST-10, TST-11, TST-12, SEC-A3)
7. Update the bilingual guides, feature docs, CHANGELOG and any ADR required by the change. (DOC-1, DOC-2, DOC-4, DOC-8)
8. Review your diff against the spec and the standards (`review-change` skill), then use `deliver-change` for runtime evidence and one draft PR or local handoff under the selected policy. A human reviews it. (GIT-1, GIT-5, SEC-A7)

## Prohibited shortcuts

- Skipping or weakening tests, including during refactoring. (TST-3, TST-7)
- Fixing a bug without first finding its root cause and writing a failing regression test. (TST-2)
- Writing endpoint implementation before the contract or editing generated code. (API-1, API-2)
- Putting business logic in routes or UI components. (ARC-1, ARC-3, ARC-5, ARC-6)
- Disabling ESLint without a justified exception permitted by the security standard. (SEC-A3)

## Working on the framework

This repository publishes standards, procedure skills, lint rules, checks, the installer and platform adapters. Use the same feature workflow for framework changes and record API steps as inapplicable when the change has no API contract.

- Rule changes update the rule, its automated enforcement where practicable, tests, and CHANGELOG. Every new MUST needs a gate or explicit human review with a reason. (DOC-2, DOC-4)
- Keep stable rule IDs and config and CLI interfaces. Breaking changes require a major version and migration notes. Keep the package, marketplace and plugin versions aligned; use `claude plugin validate .` for marketplace changes. After changing `skills/`, run `pnpm run sync:plugin-skills` to refresh the copy in the `keel` plugin (ADR-0010).
- Follow the code limits, exported JSDoc and filename rules. Never commit real secrets in tests. New dependencies need approval and a matching entry in `.framework/approved-dependencies.json`; update existing ones one at a time (`update-dependency` skill). (CPX-1, CMT-1, NAM-1, SEC-A4, DEP-1)
- Use the [standards index](standards/README.md) and [development workflow](docs/methodology/workflow.en.md). Keep both versions of user guides aligned. (DOC-8)

```sh
pnpm install --frozen-lockfile
pnpm run lint
pnpm run test
node bin/keel-check.mjs all --base origin/main
```
