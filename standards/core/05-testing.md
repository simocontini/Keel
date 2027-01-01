# TST — Testing

| ID | Rule | Enforcement |
|---|---|---|
| TST-1 | Domain functions (`domain/`) MUST have unit tests covering normal cases, boundaries and invalid input. | review + coverage report |
| TST-2 | For a feature or bug fix, write the failing test first (test-first), then the implementation. For a bug, the test reproduces the bug. | review (workflow state 3) |
| TST-3 | Before refactoring untested code, add a characterization test that freezes current behaviour (`CPX-R2`). | review |
| TST-4 | Every API endpoint has integration tests against a real, disposable database for: success, validation error, unauthenticated, unauthorized (other tenant/role), not found, conflict where applicable. | review + CI |
| TST-5 | Critical user flows (login, the main business flow of each role) have end-to-end tests. | CI |
| TST-6 | Calculations with legal or financial impact have golden tests: fixed inputs, expected outputs checked into the repo, compared exactly. | review |
| TST-7 | Tests MUST NOT be skipped, deleted, weakened or marked as expected failures to make CI green. A flaky test is fixed or quarantined through an issue with an owner and a date. | review (agents: hard rule) |
| TST-8 | Tests are deterministic: no real network, no shared database, no wall clock (inject `now`), no random without seed. | review |
| TST-9 | Test names describe behaviour: `it("rejects an empty note title")`. | review |
| TST-10 | The full suite and the Keel test gate run in blocking CI steps on every pull request. | ci-policy (`requiredCommands`) |
| TST-11 | A change to production code in services, domain, routes, repositories or features adds or changes a corresponding test. Use a matching test filename or an explicit source-to-suite mapping. | `keel check tests` |
| TST-12 | Changed production files meet the project’s per-file line threshold, 80% by default, based on a fresh LCOV report. For an exceptional case, propose a `TST-12` exception in `.framework/exceptions.json` (SEC-A3) and give the evidence in the PR body. | `keel check tests` and PR review |
| TST-13 | UI components have behavioural tests. Database migrations must run twice with zero pending files on the second run. | review and CI |
| TST-14 | Every criterion of a planned feature maps to a task, a named automated test, a check with an expected result and passing evidence for the current revision. | `keel-check specs` checks structure and test declarations. `keel-check evidence` reads the result of each named test from the report of the run. Reviewers compare criterion, expected value and assertion, because a passing test can expect the wrong value. |
| TST-15 | Every test MUST assert something the code under test produces. A test without an assertion, an `expect` without a matcher and an assertion that compares only constants pass whatever the code does. An imported assertion helper has a name that starts with `expect` or `assert`. The rule cannot tell whether the expected value is right: the reviewer compares it with the criterion. | eslint `keel/test-assertions` |

## Test pyramid

| Level | Target | Speed | Where |
|---|---|---|---|
| Unit | pure domain rules, boundaries and invalid inputs | ms | next to the code |
| Service | orchestration with fake dependencies, deterministic inputs and expected failures | ms | next to the service |
| Repository | data access and tenant isolation on a disposable database when backed by SQL | s | repository suite |
| HTTP | real registrations, session absent, insufficient role, different tenant, and status/body contract | s | HTTP integration suite |
| UI | rendering and user-visible behaviour through props and interactions | ms–s | component or feature suite |
| Database | empty schema migration, idempotent rerun, applied-file checksum integrity | s | disposable database CI |
| Contract | OpenAPI examples, generated code freshness, backward compatibility | s | CI |
| End-to-end | role-based critical flows in a browser | min | `e2e/` |

Assert visible UI behaviour, accessibility roles or text. Keep pure transformation tests and hook tests in their respective layers. Use a fresh LCOV report for each run.

The `tdd` skill applies TST-2 from the acceptance criteria in `docs/features/<feature>.md`. The `debug-systematically` skill finds a bug's root cause and closes the fix with a regression test. The `verify-done` skill maps each criterion to a test that passed in a fresh run before the work is called done.
