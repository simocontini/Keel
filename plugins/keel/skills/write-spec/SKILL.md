---
name: write-spec
description: Turn a vague idea or request into the feature spec in docs/features/<feature>.md, with numbered, testable acceptance criteria, by asking a few targeted questions one at a time. Use when a feature request leaves out who it is for, what success looks like or the rules, before new-feature writes code.
---

# Write the spec

Rules: `.framework/standards/core/06-documentation.md` (DOC-3), `05-testing.md` (TST-2). Adapted from the Superpowers brainstorming skill (MIT, see `NOTICE.md`); question ideas from GitHub Spec Kit `/clarify`.

For a proposed change, draft the spec in chat only. Do not edit the project before the plan checkpoint. During approved execution or the separate bootstrap procedure, the output is one file, `docs/features/<feature>.md`, started from `docs/features/_template.md`. No design document, brainstorming notes or second spec anywhere else.

## 1. Look before you ask
Read `AGENTS.md` (its Project details), `.framework/project.json` when it exists (a project adopted with `adopt-keel`, or one still in `bootstrap-mvp`, has none: use the README and `docs/architecture.md` when it exists; during `bootstrap-mvp`, the user's answers to its questions), the specs in `docs/features/` and the code closest to the request. Never ask what the project already answers or reopen what the user has decided. Note what the change would touch and any constraint or conflict you find.

## 2. Decide what is missing
Everything that matters is in the request ("add a CSV export button to the orders list, admins only") → draft the spec directly (step 4) and show it.
Something that changes what gets built is missing → ask (step 3). Typical gaps:
- **who**: role and permission checked by the server;
- **why** and what success looks like for them;
- **scope**: what is in, what is explicitly out (non-goals);
- **rules**: limits, validation, empty and error states, money and dates;
- **data**: what is stored, by tenant, what existing data it touches;
- **UI**: which page pattern (list, detail, form, settings, dashboard).

## 3. Ask one question at a time
- Ask only when the answer changes what gets built and nothing in the project answers it. At most five questions in total: rank them by impact.
- Say why you ask: what the answer changes.
- Until you know why they want it, ask open questions. Once you do, offer two or three concrete options with their trade-off and your pick.
- Use the user's words, not process jargon. When they say "you choose", decide, state the choice in one line and record it in the spec.
- Product name, summary and first feature in `bootstrap-mvp` are always the user's: never fill them in yourself.

## 4. Draft the spec, then persist it during execution
1. If `docs/features/<feature>.md` exists (`<feature>` being the folder name under `features/`), update it and keep what the user already agreed. Otherwise copy the template there.
2. Fill purpose, roles, rules and edge cases, API operations (or "None: <reason>") and UI.
3. Write the acceptance criteria as a numbered list, one observable behaviour each: "Given <context>, when <action>, then <observable result>." No implementation details (tables, components, libraries) in criteria. Cover the main path, each rule, the empty state, invalid input and the unauthorized role.
4. A decision you made for the user goes in the spec as yours ("Chosen by the agent: …"), so the reviewer can see it.
5. Use `plan-work` to show the full task, proof and revision fields before consent. Every criterion needs both a task and a named proof with command and expected result. The current skill format takes precedence over an outdated project-owned template. Keep the agreed plan in `## Plan`. A bootstrap spec without a plan may omit that section.
6. Still-open questions that do not block the first slice go under `## Open questions` at the end; remove the section when answered.

## 5. Confirm
Present criteria and the plan together via `guided-change`. A request for clarification or a correction does not authorize implementation. During execution, `new-feature` commits the agreed spec before or with the first code change (`keel-check specs`).

## Red flags
Writing code before the criteria are agreed; a second document with the "real" design; criteria that cannot fail ("works well", "is fast" without a number); asking questions the code answers; a list of ten questions in one message.
