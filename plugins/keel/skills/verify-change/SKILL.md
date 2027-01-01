---
name: verify-change
description: Exercise the real application, UI, HTTP endpoint or CLI against the agreed criteria in an isolated environment. Use after the automated checks, or when asked for runtime verification only. Not for running tests, lint and gates (use verify-done).
---

# Verify observed behaviour

1. Read the spec, the plan and the diff, and note the commit. When nothing can run, as with documentation or a spec alone, say why and leave its criteria pending.
2. Read the documented start and test scripts. Use a disposable environment with local services, a test database and synthetic data. Never touch production data or show secrets. Check that the running app comes from this commit. Ask before installing a missing tool.
3. Try each criterion from a real entry point: success, limits, invalid input, unauthorized and other-tenant access where they apply, and the original bug. Record arguments, exit code and output for a CLI, and method, route, status and sanitized response for HTTP. A `verify:runtime` run counts for what it really covers.
4. For UI use a real browser: the flow at the affected widths, keyboard, visible focus, loading, empty and error states, and the design system. Capture sanitized screenshots before and after when possible. Never invent one, nor claim a preview you could not open.
5. Show a table in the user's language:

| Criterion | Automated test | Entry point or action | Expected | Observed evidence | Result |
|---|---|---|---|---|---|
| 1 | test name | exact steps | observable outcome | sanitized output or capture | Pass / Fail / Blocked / Unrun |

Pass needs a matching observation, Blocked names what is missing, Unrun means you did not try. A required scenario without Pass blocks delivery. Stop the services you started, remove test data, check that HEAD and the working tree are unchanged, and return the evidence. Do not push or open a PR.
