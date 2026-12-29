## What and why
<!-- One paragraph. Link the issue. -->

## Task class
- [ ] S — small   - [ ] M — feature / fix   - [ ] L — structural (ADR: #/link)

## Workflow (docs/methodology/workflow.en.md)
- [ ] 1 Analyze — plan below lists files, layers and risks
- [ ] 2 Specify — contract / migration / feature doc / ADR updated first (or not applicable)
- [ ] 3 Test first — tests written before the implementation and seen failing
- [ ] 5 Verify — CI green, no rule disabled, no test skipped
- [ ] 6 Document — docs + CHANGELOG updated, or `Docs-Impact: none - <reason>` in a commit

## Plan
- Feature document and agreed revision
- Changes since approval, reasons and renewed consent if applicable
- [ ] Reviewed task order, actual diff, test relevance and evidence for this revision
<!-- Mode, reviewed scope, files per layer, contract changes, migrations, risks. -->

## Security impact
- [ ] No new input surface  - [ ] New input validated (SEC-1)  - [ ] Authorization + other-tenant tests (SEC-2, TST-4)
- [ ] No new dependency  - [ ] New dependency approved in `.framework/approved-dependencies.json` (DEP-1)

## Evidence
<!-- Test names, screenshots for UI, CI run link. If you need an exception under TST-12, include a visible Tests-Waiver line with the specific reason and supporting evidence. -->

Checked commit and base:
CI / preview status:

| Criterion | Passing test | Runtime observation or reason inapplicable | Result |
|---|---|---|---|

<!-- Include sanitized UI evidence when relevant. Distinguish Pass, Fail, Blocked and Unrun. A human reviews the current PR head and decides on release separately. -->

## Authored by
- [ ] Human  - [ ] AI agent (tool: ______) — reviewed by a human before merge
