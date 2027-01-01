---
name: new-endpoint
description: Add or change an HTTP API operation contract-first (OpenAPI, codegen, validation, authorization, integration tests, docs). Use whenever a request/response shape, route, status code or error changes. Not for a change behind the contract that leaves it as it is (use new-feature).
---

# New or changed endpoint

Rules: `.framework/standards/core/10-api-contracts.md`, `07-security.md`, profile backend layout.

1. **Locate** the resource file in `routes/` and the matching service. Read one similar operation fully, including its tests.
2. **Contract first** — edit `packages/api-spec/openapi.yaml`:
   - `operationId` verb-first camelCase (`listNotes`, `createNote`);
   - request schema with formats, `maxLength`, `maxItems`, required fields;
   - success response with the operation's own payload schema when it has a body, or an empty `204` when it has none;
   - error responses 400/401/403/404/409/422 as applicable, all using the common problem response (API-4);
   - one example per response with a body (an empty `204` has none); pagination for lists;
   - money in minor units, dates `YYYY-MM-DD`.
   Breaking change? Keep existing consumers compatible or introduce a new API version (API-5) and say so in the PR.
3. **Regenerate**: `pnpm run codegen`. Never edit generated files. Commit contract + generated code together.
4. **Tests first** with the `tdd` skill (integration, real disposable DB): success, validation error with a stable problem type, unauthenticated, wrong role, other tenant's resource (must be 403/404, never data), not found, conflict. Confirm that the tests for added or changed behaviour fail; a test for behaviour the change keeps (for example an existing role check) may already pass and still counts.
5. **Implement**:
   - route: validate with the generated schema → authorize (deny by default, check tenant/owner) → call one service → map to the response DTO;
   - service: use case, transaction, calls domain + repositories;
   - repository: parameterized queries only;
   - errors: typed domain errors mapped to problem responses; no stack traces in responses;
   - frontend: if a page consumes the operation, update its hook to the regenerated client, with its test.
6. **Review and document**: `review-change` on the diff, then `docs/features/<feature>.md` API section and CHANGELOG entry (`update-docs`). Commit.
7. **Verify** with `verify-done` on that commit: typecheck, lint, tests, `keel check api` (freshness, examples, routes and compatibility), and `keel-check all`. Find the cause of any failure with `debug-systematically`.
