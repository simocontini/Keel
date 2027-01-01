---
name: write-adr
description: Write an Architecture Decision Record for a structural choice (new module, infrastructure, dependency with wide impact, schema strategy, security model, deviation from a framework MUST). Use in workflow state 2 for class L tasks. Not for comparing the options (use architecture-design).
---

# Write an ADR

1. Next number: highest `docs/adr/NNNN-*.md` + 1. File name `NNNN-short-title.md` (kebab-case).
2. Copy `.framework/templates/adr/0000-template.md` (from the framework) and fill:
   - **Status**: Proposed (only a human sets Accepted);
   - **Context**: forces, constraints, current state with file references;
   - **Options**: at least two real alternatives, with pros/cons;
   - **Decision**: what and why, in imperative sentences;
   - **Consequences**: positive, negative, follow-up work, how it will be verified (tests/CI gates);
   - **Rules affected**: framework rule IDs (e.g. `DB-3`) and any exception granted.
3. Accepted ADRs are immutable; to change a decision write a new ADR with `Supersedes: NNNN`.
4. Link the ADR from the PR and from the affected docs.
