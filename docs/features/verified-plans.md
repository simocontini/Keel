# Verified development plans

## Purpose
Show the complete plan before consent, preserve the agreed work in one feature document and flag omissions before handoff.

## Roles
The user controls scope and release. The agent plans, implements and records evidence. Reviewers verify consent and whether the named tests genuinely establish the claims.

## Acceptance criteria
1. A seventh criterion without its own coverage blocks delivery even when the suite passes.
2. Missing tests, uncompleted tasks, broken links and stale or failing proof records block handoff.
3. A material edit to a recorded plan needs a new, explained revision. Ticks and results alone do not.
4. Unplanned paths and a removed plan block delivery. Initial bootstrap and unchanged legacy projects still work.
5. The installed planning instructions present scope, depth, risks, rollback, ordered tasks and proof before consent.
6. Execution and resumption follow that revision. Distribution to agents and the Claude plugin preserves the same instructions.

## Rules and edge cases
Keep the default approval pause and supported autonomy modes. A new scope always needs consent. Never execute commands read from Markdown. History is evidence for review, not authentication.

## API operations
None. This change uses Git, the existing specs check and the installed procedure skills.

## UI
Chat and CLI output in the existing workflow.

## Plan
Scope: Require a complete feature plan, ordered execution, evidence and visible revision history in Keel and its installed instructions.
Risks: Old projects and initial bootstrap must continue to work. A test name alone cannot establish semantic coverage.
Rollback: Restore the prior package and matching marketplace pin, sync the previous managed files and retain product history.
- [x] T1 | 1,2 | - | checks/specs.mjs, checks/lib/plan.mjs, test/plan.test.mjs | Check links, proof and completion in the specs gate.
- [x] T2 | 3,4 | T1 | checks/lib/plan-history.mjs, checks/lib/plan.mjs, checks/specs.mjs, test/plan.test.mjs, test/workflow.test.mjs | Compare recorded revisions and the paths in the diff. Rehearse bootstrap and a changed product.
- [x] T3 | 5,6 | T2 | AGENTS.md, templates/AGENTS.md, templates/docs/features/_template.md, templates/github/pull_request_template.md, .github/pull_request_template.md, test/skills.test.mjs, test/workflow.test.mjs, skills/guided-change/SKILL.md, plugins/keel/skills/guided-change/SKILL.md, skills/plan-work/SKILL.md, plugins/keel/skills/plan-work/SKILL.md, skills/write-spec/SKILL.md, plugins/keel/skills/write-spec/SKILL.md, skills/execute-plan/SKILL.md, plugins/keel/skills/execute-plan/SKILL.md, skills/verify-done/SKILL.md, plugins/keel/skills/verify-done/SKILL.md, skills/deliver-change/SKILL.md, plugins/keel/skills/deliver-change/SKILL.md, skills/tdd/SKILL.md, plugins/keel/skills/tdd/SKILL.md, skills/new-feature/SKILL.md, plugins/keel/skills/new-feature/SKILL.md | Provide one proportional proposal, tasks and handoff. Sync the plugin.
- [x] T4 | 4,5,6 | T3 | standards/core/06-documentation.md, standards/core/05-testing.md, docs/methodology/workflow.en.md, docs/methodology/workflow.it.md, docs/getting-started.en.md, docs/getting-started.it.md, CHANGELOG.md | Explain migration and human review. Exercise the installed package and prepare the separate starter update.

## Proof
- P1 | 1 | test/plan.test.mjs | rejects a seventh criterion without proof | node --test test/plan.test.mjs | An uncovered criterion is named.
- P2 | 2 | test/plan.test.mjs | refuses incomplete or stale evidence | node --test test/plan.test.mjs | Missing or invalid results and tasks fail.
- P3 | 3 | test/plan.test.mjs | requires a new revision for a silent rewrite | node --test test/plan.test.mjs | Progress passes, silent edits fail and a documented revision passes.
- P4 | 4 | test/plan.test.mjs | guards the file scope and preserves bootstrap | node --test test/plan.test.mjs | Initial setup passes, scope drift fails.
- P5 | 5 | test/skills.test.mjs | show the full agreement before approval | node --test test/skills.test.mjs | A concrete proposal precedes consent.
- P6 | 6 | test/workflow.test.mjs | keeps the plan and proof procedure on install and sync | node --test test/workflow.test.mjs | Installed instructions preserve the agreed revision and proof requirements.

## Revisions
- R1 | Apply the agreed planning, revision and verification flow to the framework.

## Evidence
- P1 | R1 | pass | Criterion 7 is named when only the first six have proof.
- P2 | R1 | pass | Missing, skipped and stale references and incomplete tasks failed the targeted checks.
- P3 | R1 | pass | Progress-only edits passed. A changed criterion needed R2 and a reason. Rewriting R1 failed.
- P4 | R1 | pass | The bootstrap fixture passed. Missing plans, old evidence and an extra file were rejected.
- P5 | R1 | pass | Entry points and the installed template require a full proposal and matching proofs.
- P6 | R1 | pass | Fresh install and sync exposed the procedure and preserved the project template. Claude marketplace validation passed.
