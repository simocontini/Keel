# Development workflow

The same state machine is followed by humans and AI agents. Each state ends with
**an artifact that can be checked**: a state without its artifact is not done.

Start with the eight-step feature procedure in the project’s root `AGENTS.md`. Write acceptance criteria, define the OpenAPI contract and generate its artifacts before writing failing tests. This guide expands that procedure for triage and review.

## 1. Classify the task

| Class | Examples | Mandatory states |
|---|---|---|
| **S — small** | typo, text, a contained fix or calculation in up to 3 source files of one area (`small-change` skill) | 0, 3, 4, 5, 7 (3 not for comments and texts; + 6 if behaviour or text changes) |
| **M — feature / fix** | new screen, new endpoint, larger fix, anything with permissions, payments, data, configuration or a dependency patch | all states 0–9 (2 only if the contract or a spec changes) |
| **L — structural** | new module or service, schema change, new dependency, security/auth change, new infrastructure, deviation from a MUST | all states + ADR in state 2 + design review before state 4 |

When in doubt, pick the higher class. The class is written in the PR template.

`keel-check` derives class S from the diff, so nobody has to trust the label:

| Derived class | How it is recognized | What is required |
|---|---|---|
| Comments | same code once comments and formatting are removed; comments that direct a tool do not count | existing checks |
| Text | only text in JSX and in `title`, `alt`, `placeholder` and `aria-` labels | a line of documentation |
| Small change | up to 3 source files and 80 changed lines in one area, with a changed test, and no sign of permissions, payments, data, routes, contracts or configuration | test, coverage and a line of documentation |
| Anything else | | spec and plan |

The `specs` check prints the class and the reason. `shortPath` in `.framework/config.json` changes the limits, adds sensitive paths and words, or turns the short path off. A feature without a spec that grows beyond three times the line limit needs one.

## 2. States

```
0 Intake → 1 Analyze → 2 Specify → 3 Test first → 4 Implement → 5 Verify
   → 6 Document → 7 Human review → 8 Release → 9 Learn
                 ↑__________ failed verification or review ________|
```

| # | State | What happens | Exit artifact (checked by) |
|---|---|---|---|
| 0 | Intake | Restate the request, pick the class, list open questions. Agents ask before assuming on anything irreversible. | Issue/task with class and acceptance criteria (review) |
| 1 | Analyze | Read the relevant code, docs and ADRs; locate the layers involved; find existing tests and similar features to copy. | Short plan in the PR description: files to touch, layers, risks (review) |
| 2 | Specify | Draft the feature spec, then update OpenAPI and regenerate its artifacts. Include a migration plan and an ADR where applicable. | Diff on `openapi.yaml` / `docs/features/*` / `docs/adr/*` (review, CI contract checks) |
| 3 | Test first | Write tests that express the acceptance criteria and fail now. Bugs: a test that reproduces the bug. Refactoring: characterization tests. | Failing tests committed before the implementation (review of commit order) |
| 4 | Implement | Smallest change that makes the tests pass, respecting layers, naming, complexity and comments. | Code (eslint, typecheck) |
| 5 | Verify | Run everything locally, then in CI: typecheck, lint, tests, contract freshness, `keel-check all`. Never bypass a gate (SEC-A3). | Green CI run (ci-policy) |
| 6 | Document | Feature doc, CHANGELOG, README/commands, glossary, ADR status; or a `DOC-1` exception. | Docs diff (`keel-check docs`) |
| 7 | Human review | A human reviews the PR against the template checklist. Agents never approve or merge their own PR. | Approved PR (branch protection) |
| 8 | Release | Merge, deploy through the pipeline, run migrations through the runner, watch errors. Production actions need human confirmation. | Release note / deploy log (review) |
| 9 | Learn | Anything surprising becomes a rule, a test, a lint, a skill update or a `docs/lessons/` entry. | Follow-up PR or issue (review) |

## 3. Definition of Done (class M)

- [ ] Acceptance criteria from state 0 are covered by tests that passed in CI.
- [ ] Contract changed first; generated code regenerated; compatibility checked.
- [ ] No ESLint error, no new `eslint-disable`, complexity ≤ 15 everywhere.
- [ ] New exported functions documented (CMT-1); names follow NAM.
- [ ] Authorization tested for the unauthorized and other-tenant cases.
- [ ] No new dependency without approval (DEP-1); no secret (SEC-3).
- [ ] Docs and CHANGELOG updated (DOC-1/2).
- [ ] Human review approved.

## 4. How agents use this workflow

- The skills in `skills/` implement states 1–6 for the common tasks
  (`write-spec`, `plan-work`, `new-feature`, `new-endpoint`, `new-migration`,
  `tdd`, `debug-systematically`, `verify-done`, `review-change`,
  `refactor-complexity`, `update-dependency`, `update-docs`, `security-review`,
  `write-adr`, `adopt-keel`, `bootstrap-mvp`).
- An agent reports the current state at each step ("State 3 — tests written,
  4 failing as expected") so the human can stop it early.
- Use `write-spec` and `plan-work` for feature work. Record the complete agreement before the first feature code commit. A change with no feature behind it explains the reason in the PR. State 5 uses `verify-done` to map every criterion to fresh evidence. Use `review-change` to inspect the diff.
- State 3 follows the `tdd` skill: each acceptance criterion in the spec in
  `docs/features/` becomes at least one test that is watched failing. The spec
  stays the only source: no separate plan or test list.
- When a gate fails or a bug appears, the agent finds the cause with the
  `debug-systematically` skill and closes every bug with a regression test, or
  stops and reports. It does not weaken the gate.

## Guided changes

After setup, ask for a change in plain language. For a small change the `small-change` skill shows it in one message and makes it after your yes. It makes a change to text or comments at once when your request says exactly what to change, except in `assisted` mode. For the others the `guided-change` skill reads the project and prepares a proposal using `write-spec` and `plan-work`. It includes scope, risks, affected paths, ordered steps and a check for each criterion. The proposal stays in chat. You can revise or cancel it before any branch, file, generated contract or commit changes.

In balanced mode, approval of the current proposal starts `execute-plan` immediately. It records the plan in the feature spec, then works test first. If the agreed scope or risk changes, review the revised plan. For a long task, resume from the latest verified step and confirm approval again if the conversation was lost. Standalone planning always stops before implementation.

Set the optional `workflow` section in the project's `.framework/config.json`. Merge it into the existing object. Review changes to permissions and autonomy like code. The settings of the target branch apply until the change is merged, so a pull request cannot relax its own checks or raise its own autonomy.

```json
{
  "workflow": { "mode": "balanced", "staging": "off", "review": "solo" }
}
```

| Mode | Plan approval | Implementation | Draft PR | Staging if configured |
|---|---|---|---|---|
| `assisted` | Ask | Confirm each phase | Ask | Confirm before trigger |
| `balanced` (default) | Ask | Continue | Automatic | Existing pipeline |
| `autonomous` | Automatic for clear, authorized scope | Continue | Automatic | Existing pipeline |

`review` says who decides on a pull request. With `solo` (default) the developer reads it and merges it. With `team` another person approves it. `pnpm exec keel protect` shows the matching GitHub rules for the default branch.

`staging` accepts `off` (default) or `pipeline`. The latter lets the agent report an existing authorized preview for the checked commit. Keel installs no deployment pipeline. Keep production protected, and require separate human approval for release. Existing ADR, permissions, dependency and destructive action rules apply in every mode.

### Verify a change

- `pnpm exec keel workflow` prints the policy as JSON without editing anything. The project gate rejects unknown workflow options.
- After committing, run `pnpm exec keel workflow ready --base origin/main` from the project root. Use your actual target, or `main` for a local repository. The CLI runs declared `typecheck`, `lint`, `test`, `build` and optional `verify:runtime` scripts, followed by every Keel check. Only run reviewed scripts in a trusted checkout. Keep runtime checks isolated and non-interactive. Changes to HEAD, base or the working tree invalidate the result.
- `verify-change` records actual UI, API or CLI results, including sanitized screenshots where appropriate. Required failures, blockers and unrun scenarios prevent handoff. `deliver-change` updates one draft PR or reports locally. It reports CI and preview status for that exact SHA separately.

The agent follows the chat checkpoint. The CLI cannot authenticate consent. Use protected branches and deployment approvals for enforcement. To rehearse, ask for a small change, confirm the branch and diff stay unchanged before approval, revise the plan once, then approve. Check the first failing test, the corrected behaviour and the local or draft PR evidence. A failed runtime scenario should block delivery.

## Verified plans

Before any edit the user sees the complete proposal. Include objective, exclusions, assumptions, files, users, effects, risks, rollback and delivery target. Order tasks by prerequisites. For each observable criterion include a test title, command and expected result. A small editorial change can fit on one line. For longer work add phases with entry and exit conditions, the current slice and the next task. Split independent deliveries. A changed scope requires renewed approval even in autonomous mode.

Use the same numbers, paths, wording and checks after the checkpoint. Record the agreement in `docs/features/<feature>.md` before changing code. The following example shows the machine-checked sections after verification. Start with open boxes and an empty Evidence section. The ordinary purpose, roles, rules, API and UI sections still apply.

```markdown
## Acceptance criteria
1. The count starts at zero.

## Plan
Scope: Initial count on the home page. No storage.
Risks: Old selections could survive a reload.
Rollback: Restore the static page.
- [x] T1 | 1 | - | src/features/home/home.tsx, src/features/home/home.test.tsx | Display and test the initial count.
- [x] T2 | 1 | T1 | CHANGELOG.md | Check the page and update the change log.

## Proof
- P1 | 1 | src/features/home/home.test.tsx | starts at zero | pnpm test | Opening / shows zero.

## Revisions
- R1 | Initial counter.

## Evidence
- P1 | R1 | observed | Chromium showed zero on reload.
```

- Keep one row per line. Separate columns with a single vertical bar. Use commas for lists. Name every changed path exactly, including docs, tests, generated files, deleted files and both sides of renames. The plan itself is implicit.
- Task columns are ID, criterion numbers, earlier dependencies or a dash, paths and action. Proof columns are ID, criterion numbers, tracked JS/TS test or spec file, literal `it` or `test` title, command and expected outcome. One proof may cover several criteria if it exercises all of them. Include real runtime steps for interactive work.
- With `tests.requireResults: true` the result of each proof comes from the JSON report of the test run. `keel-check evidence` blocks a named test that failed, was skipped or did not run, and puts criterion, expected value and assertions side by side in the summary of the CI run. The Evidence section then holds only runtime observations, with the status `observed`. Without reports record one result per proof with its ID, revision, status and observation. Only `pass` allows handoff. Do not mark an unrun, blocked or failed check as passed. Resume at the first unverified task whose dependencies are satisfied.
- For a new agreement show the difference, explain why, obtain consent and append the next reason, for example `- R2 | Add keyboard reset.` Keep previous reasons unchanged. Clear old results and verify all proofs against R2. Progress ticks and evidence alone need no revision. The check compares successive Git versions, including intermediate commits. A later entry cannot silently excuse an earlier rewrite.
- Run `pnpm exec keel-check specs --base origin/main` on committed work to see omissions. An unfinished plan blocks delivery by design. After completing all tasks, run `pnpm exec keel workflow ready --base origin/main` on the clean commit. Use the actual target branch. Commands in Markdown are descriptive. Keel never runs them. Reviewers verify consent, test relevance and actual results separately.

**Upgrade.** Unchanged old specifications and first bootstrap remain valid. A product with `.framework/project.json` at the merge base must record a fresh revision by the first commit that changes feature code. A changed plan is also checked in other projects. For a legacy feature retain the requirements, number them, migrate the plan to this format and start at R1. A bootstrap specification for future work omits the plan until implementation. The legacy spec waiver cannot override a plan error. Updates preserve project-owned templates. Compare them with `node_modules/@keel/ai-framework/templates/` after sync. For rollback restore the previous package pin, lockfile and matching adapters together.
