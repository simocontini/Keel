---
name: verify-change
description: Exercise the real application, UI, HTTP endpoint or CLI against the agreed criteria in an isolated environment. Use after the automated checks or when asked for runtime verification only.
---

# Verify observed behaviour

1. Read the spec, approved plan and actual diff. Identify the commit and runtime affected. For a documentation-only or spec-only change explain why runtime is inapplicable and leave any unimplemented feature criteria pending.
2. Inspect documented startup and test scripts. Use a disposable environment, local services, a test database and synthetic data. Never modify production data or disclose secrets. Verify the app under test comes from the current revision. Do not silently install missing tools.
3. Exercise each applicable criterion through a real entry point. Include success, boundary and invalid input, unauthorized and cross-tenant access where applicable, plus the original regression. For CLI record arguments, exit and output. For HTTP record method, route, status and sanitized response. Reuse an observed `verify:runtime` run for scenarios it actually covers.
4. For UI changes use a real browser. Check the user flow at affected widths, keyboard navigation, visible focus, loading, empty and error states. Compare with the design system. Capture sanitized before/after screenshots where available, including the relevant state. Link only authorized artifacts. Never invent a screenshot or claim a preview was tested when it was unavailable.
5. Present a compact walkthrough and table in the user's language.

| Criterion | Automated test | Entry point or action | Expected | Observed evidence | Result |
|---|---|---|---|---|---|
| 1 | test name | exact steps | observable outcome | sanitized output or capture | Pass / Fail / Blocked / Unrun |

Use Pass only for a matching observation, Fail for a mismatch, Blocked for a missing prerequisite and Unrun when no attempt was made. Explain any missing artifact. Required scenarios without a Pass block delivery. UI inspection complements automated tests. Stop any services you started, clean up fixtures and confirm HEAD and the working tree are unchanged. Return evidence to the caller without pushing or opening a PR.
