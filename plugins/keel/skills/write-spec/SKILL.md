---
name: write-spec
description: Turn a vague idea or request into the feature spec in docs/features/<feature>.md, with numbered, testable acceptance criteria, by asking a few targeted questions. Use when a feature request leaves out who it is for, what success looks like or the rules. Not for tasks and proofs (use plan-work), nor for a small change (use small-change).
---

# Write the spec

Rules: DOC-3 and TST-2. Adapted from the Superpowers brainstorming skill (MIT, see `NOTICE.md`); question ideas from GitHub Spec Kit `/clarify`.

Before approval the spec is a draft in chat. During execution or `bootstrap-mvp` the output is one file, `docs/features/<feature>.md`, from `docs/features/_template.md`. No design document, brainstorming notes or second spec anywhere else.

## 1. Look before you ask
Read the Project details in `AGENTS.md`, `.framework/project.json` and `docs/architecture.md` when they exist, the specs in `docs/features/` and the closest code. Never ask what the project answers, nor reopen what the user decided. Note constraints and conflicts.

## 2. Find what is missing
If the request is complete, draft the spec and show it. Otherwise look for gaps that change what gets built:
- **who**: role and permission checked by the server;
- **why**, and what success looks like;
- **scope**: what is in and what is out;
- **rules**: limits, validation, empty and error states, money and dates;
- **data**: what is stored, for which tenant, what existing data it touches;
- **UI**: the page pattern (list, detail, form, settings, dashboard).

## 3. Ask well
- At most five questions, the most important first, one at a time. Say what the answer changes.
- Ask openly until you know why they want it. Then offer two or three options with the trade-off and your pick.
- Use the user's words. When they say "you choose", decide and say so in one line.
- In `bootstrap-mvp` the product name, summary and first feature always come from the user.

## 4. Write it
1. Update the existing file of the feature (the folder name under `features/`) and keep what was agreed. Otherwise copy the template.
2. Fill purpose, roles, rules, edge cases, API operations (or "None: <reason>") and UI.
3. Write numbered acceptance criteria, one observable behaviour each: "Given …, when …, then …". Cover the main path, each rule, the empty state, invalid input and the unauthorized role. No tables, components or libraries, and nothing that cannot fail ("is fast" without a number).
4. Mark your own decisions: "Chosen by the agent: …".
5. Put questions that do not block the first slice under `## Open questions`, and remove the section when they are answered.

Add tasks and proofs with `plan-work` and present everything through `guided-change`. A bootstrap spec without code may omit the plan. `new-feature` commits the agreed spec before or with the first code.
