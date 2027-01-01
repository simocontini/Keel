---
name: new-migration
description: Change the database schema with a versioned, immutable, expand/contract SQL migration and its tests. Use for any table, column, index, constraint, function or reference-data change. Not for queries that leave the schema as it is (use new-feature).
---

# New migration

Rules: `.framework/standards/core/11-database.md`. Class L task: an ADR is required for new tables of a new aggregate or for destructive changes.

1. **Never** use schema push/sync commands, never edit an applied migration, never run against a shared database (SEC-A5, DB-9).
2. Check the current state read-only on your local/ephemeral database with the project's migration status command (the script `package.json` or the README documents, for example `pnpm run db:status`). If the project has none, compare the files in the migrations folder with the applied migrations recorded in the database, and do not add a script without asking.
3. Plan expand/contract:
   - **expand** (this PR): add nullable columns / new tables / new constraints `NOT VALID` then validate; dual-write in code if replacing a column;
   - **contract** (later PR, after release): drop old columns/code paths.
   The previous app version must keep working on the new schema.
4. Create `migrations/NNNN_<snake_description>.sql` with the next number. One transaction; mark exceptions explicitly and document recovery.
5. Put constraints in the database (FK, NOT NULL, CHECK, UNIQUE/EXCLUDE). Multi-tenant tables carry the tenant key and an index on it.
6. Update ORM types (types only) and repositories.
7. Tests, written first with the `tdd` skill: migration from empty DB, migration from previous schema fixture, idempotent second run, repository tests on the new shape.
8. Docs: data model section of the feature doc, `docs/runbooks/` if operators must do anything, CHANGELOG.
