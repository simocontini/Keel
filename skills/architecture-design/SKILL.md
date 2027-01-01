---
name: architecture-design
description: Compare viable designs against existing boundaries, data ownership and migration cost. Use for class L choices, new services, authentication changes or a requested design review before coding. Not for finding out whether something is possible (use technical-research), nor for recording a decision already taken (use write-adr).
---

# Compare designs

Read the profile, current architecture, ADRs, source and constraints. Keep planning read-only.

1. Map the current flow with concrete paths. Show a short before/after diagram of service boundaries, data owners and trust boundaries. Where evidence is missing, use `technical-research`.
2. Compare at least two viable options on identical criteria. Include the smallest incremental approach when feasible. For each, outline public interfaces, responsibilities, compatibility, security, failure handling, migration, rollback, test strategy and operational cost.
3. Recommend one option. Explain the trade-off most likely to change the decision and identify who needs to review it. Include a focused decision question in the plan.
4. Return the comparison in chat. After approval, execution records the selected design with `write-adr`. Only a human accepts a proposed ADR. No implementation here.
