---
name: security-review
description: Review a change for security issues against the Keel SEC standard (input validation, authorization, secrets, injection, uploads, logging, dependencies, CI, AI-agent rules). Use before requesting human review on any class M/L change (`review-change` calls it), or when asked for a security review. Not for the general review of a change (use review-change).
---

# Security review

Rules: `.framework/standards/core/07-security.md`. Output a table: finding, rule ID, file:line, severity (high/medium/low), fix.

1. Scope: `git diff <base>...HEAD`, where `<base>` is the PR's target branch as `origin/<target>` (the base `review-change` passes; when no target is known, the base `keel-check` resolves without `--base`: `FRAMEWORK_BASE_REF`, then `baseRef` in `.framework/config.json`, default `origin/main`). List entry points touched (routes, jobs, webhooks, uploads, CLI, AI calls).
2. For each entry point check:
   - **SEC-1** input validated by the generated schema before use; no raw `req.body` persisted;
   - **SEC-2** authorization server-side, deny by default, tenant/owner checked on every record (try: another tenant's id);
   - **SEC-4** queries parameterized; no shell strings; no `eval`/`new Function`;
   - **SEC-8** uploads: size, content type by bytes, storage location, parser limits;
   - **SEC-9/10** logs and errors leak nothing sensitive;
   - **SEC-12** LLM output validated and never executed or auto-activated.
3. Secrets: `pnpm exec keel-check secrets --base <base>`.
4. Dependencies: `pnpm exec keel-check dependencies --base <base> --verify-registry`; run the package manager audit.
5. CI changes: `pnpm exec keel-check ci-policy`.

A project on npm or Yarn runs these commands with `npx` or `yarn` instead of `pnpm exec`, and its own audit (`npm audit`; Yarn 1 `yarn audit`; Yarn 2.4 and later `yarn npm audit --all --recursive`; Yarn 2.0 to 2.3 have no audit command, so ask the user to approve upgrading Yarn to 2.4 or later before the audit, as in `update-dependency`).
6. Tests: confirm unauthorized/other-tenant tests exist for each new operation (TST-4).
7. Report findings; fix high severity before review. Never mark a finding as accepted yourself: accepted risk needs an ADR approved by a human.
