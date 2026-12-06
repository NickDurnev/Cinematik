---
name: db-migration
description: Use when adding or changing a table, column, index or enum in `apps/api` ("add a column", "new table", "change the schema", "drizzle migration"). Local database only.
---

# Change the database schema

The workflow and its rules are in [docs/data-model.md › Migrations](../../../docs/data-model.md#migrations) and the `api/database` rule. This skill is the order of work. It runs only against the local database (Docker Postgres on port 5433, `STAGE=local`).

## Preconditions

- Local Postgres runs: `make db`.
- The local database has every migration on `dev`: `make db-migrate`.
- You know which module owns the table ([docs/data-model.md](../../../docs/data-model.md)).

## Steps

1. Edit the owning module's `apps/api/src/<module>/schema.ts`. Follow `apps/api/src/reviews/schema.ts` (uuid id, snake_case columns, `...timestamps`, an exported row type). Never edit `apps/api/drizzle/schema.ts`.
2. Generate the migration from `apps/api`:
   ```bash
   cd apps/api && STAGE=local npx drizzle-kit generate
   ```
   It writes a new `apps/api/drizzle/<nnnn>_<name>.sql` and updates `apps/api/drizzle/meta/` (a snapshot and `_journal.json`).
3. Read the SQL. Check that it does only what you meant, and that a change that drops or rewrites data is intended.
4. Apply it: `make db-migrate` (from the repository root; it runs the local-database guard first).
5. Update the code that reads the table: repository, DTOs, row types in specs, and the web types in `apps/web/src/types/` if the web app sees the field. A new enum value changes the web type that mirrors it.
6. Fresh-database check: `make db-reset`, then `make api`, and confirm that the API starts without errors. Restore `apps/api/generated/i18n.generated.ts` after the API ran.
7. Update [docs/data-model.md](../../../docs/data-model.md) for the new table or column (`sync-docs`).

## Done

- One new `.sql` file plus the changed files in `apps/api/drizzle/meta/`, all committed together.
- `make db-reset` and an API start succeed; `make ci` passes.
- `docs/data-model.md` describes the new schema. A data-dropping migration has a sentence in the PR description that says what happens to existing rows.

## Never

- Run `drizzle-kit push`, change the database by hand, or run drizzle-kit or `db:migrate` with `STAGE=dev` or `STAGE=prod`.
- Edit, rename or renumber a migration that is already on `dev`. Fix a bad migration with a new one.
