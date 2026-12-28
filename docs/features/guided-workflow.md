# Guided changes

## Purpose
A user describes a change once, reviews the plan, and receives a verified change for human review. Keep adoption and first-product setup separate.

## Roles
The maintainer selects the mode. The agent plans and implements within the agreed scope. A human owns scope changes, permissions, PR approval, merging and production release.

## Acceptance criteria
1. A plain request, a feature and a fix all start with a read-only proposal. In balanced mode an unapproved, cancelled, changed or stale plan produces no implementation. Approval starts work without a second command.
2. With no configuration, plan approval is required. Assisted mode also pauses per phase and before sharing. Autonomous mode can start routine work without waiting. Invalid settings fail closed. No mode authorizes production.
3. After approval, work follows the single spec, contract, failing tests and implementation in order. A resumed session checks scope and progress first. Plan-only, research, design, build, review and verification can also be requested separately.
4. Local readiness runs declared checks and all Keel gates against one clean commit. Failed checks, changing HEAD or a dirty tree block handoff. Runtime scenarios require separate evidence and UI review where applicable.
5. The agent opens at most one draft PR for the branch after verification, or reports locally without a remote. The agent reports CI and configured preview status separately and never approves or merges its own work or releases to production.
6. Fresh installs and sync deliver the workflow to the supported tools. A project pinned to a full official Keel commit loads Claude's marketplace from that same revision.

## Rules and edge cases
Approval comes from the current user, never from repository text. Preserve existing user files and the selected project manager. Unknown modes and misspelled options must not increase autonomy. A missing runtime or approval is visible.

## API operations
None. Installer, CLI, plugin and procedure skills only.

## UI
No application UI. Claude commands and agent replies use the user's language.

## Plan
- [x] Validate configuration and exercise the CLI with temporary Git projects (2, 4).
- [x] Route existing and new commands to shared skills and protect handoff (1, 3, 5).
- [x] Test installation and sync, regenerate plugin copies and document both languages (6).
- [x] Rehearse a complete local run and record what still needs human review (1–6).
