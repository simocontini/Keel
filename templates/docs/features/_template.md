# <Feature name>

Use this structure for the full proposal in chat. After the checkpoint copy the agreed content into `docs/features/<feature>.md` before implementation. Remove these instructions and replace every placeholder. Keep one item per line. Use commas within lists, exact repository paths and a vertical bar between fields. See the plan-work skill for a filled example.

## Purpose
<Who benefits, observable change, constraints and exclusions>

## Roles
<Who can do what and how access is checked>

## Acceptance criteria
1. Given <state>, when <action>, then <observable result>.
2. Given <boundary>, when <action>, then <observable result>.

## Rules and edge cases
<Invariants, assumptions, empty states and failures>

## API operations
<Operation IDs or reason no API change is needed>

## UI
<Entry points, shared components and interactions, or reason inapplicable>

## Plan
Scope: <included and excluded changes, affected layers, target and delivery>
Risks: <specific failure modes, mitigations and approvals>
Rollback: <safe recovery steps>
- [ ] T1 | 1 | - | <source path>, <test path> | <independently verifiable action>
- [ ] T2 | 2 | T1 | <path>, CHANGELOG.md | <follow-up action and exit check>

## Proof
- P1 | 1 | <test file> | <exact test title> | <command> | <expected result>
- P2 | 2 | <test file> | <exact test title> | <command> | <expected boundary and runtime result>

## Revisions
- R1 | <reason for this agreement>

## Evidence
<Runtime observations only, e.g. - P1 or the format in plan-work. Leave empty when the test report is enough>
