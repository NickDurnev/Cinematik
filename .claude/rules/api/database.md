---
paths:
  - "apps/api/**"
---

# API database

Applies to `apps/api`. Tables, owners and the migration workflow are in [docs/data-model.md](../../../docs/data-model.md). This rule adds the conventions.

## Schema

- Each module declares its tables in its own `schema.ts`; `apps/api/drizzle.config.ts` reads `./src/**/schema.ts`. `apps/api/drizzle/schema.ts` is old introspection output: never edit it to change the schema.
- Follow `apps/api/src/reviews/schema.ts`: `uuid("id").primaryKey().defaultRandom()`, snake_case column names in the database and in TypeScript, `...timestamps` from `@/utils/columns`, and `export type X = typeof table.$inferSelect`.
- Enums are `pgEnum` (examples in `apps/api/src/pairs/schema.ts`). A new enum value needs a migration, and the web types that mirror the enum (`apps/web/src/types/`) change in the same PR.
- Declare foreign keys with `references(() => users.id, { onDelete: "cascade" })` when the row has no meaning without its parent, as the pair tables do.

## Repositories

- Inject the connection exactly like `apps/api/src/reviews/reviews.repository.ts`: `@Inject(DATABASE_CONNECTION) private readonly database: NodePgDatabase`.
- Use the query builder (`select().from().where()`, `insert().values().returning()`). Do not use `db.query.*`: the Drizzle instance registers only the auth schema for relational queries (`apps/api/src/database/drizzle.provider.ts`).
- Write values into SQL only through Drizzle operators or the `sql` tagged template with `${value}` placeholders, which Drizzle sends as parameters. Never build SQL by string concatenation. Use `sql.raw` only for values that your code produced, never for request input.
- Wrap each method in `try/catch`, log with the class `Logger` (message plus `error.stack`) and throw a Nest exception, as the existing repositories do.
- Keep business decisions in the service. A repository answers "what is in the database", not "is this allowed".
- If several writes must succeed or fail together, run them in `this.database.transaction(async tx => { ... })` and use `tx` for every query inside.

## Migrations

Follow [docs/data-model.md › Migrations](../../../docs/data-model.md#migrations). The `db-migration` skill walks through it. The rules that must not be broken:

- Change the schema only through a generated migration: edit `schema.ts`, run `STAGE=local npx drizzle-kit generate` from `apps/api`, read the SQL, apply it with `make db-migrate`.
- Never run `drizzle-kit push`, and never run drizzle-kit or `db:migrate` with `STAGE=dev` or `STAGE=prod`.
- Commit the new `.sql` file together with the files drizzle-kit changed in `apps/api/drizzle/meta/` (the snapshot and `_journal.json`).
- Never edit, rename or renumber a migration that is already on `dev`. The journal decides the order, not the file name. Fix a bad migration with a new one.
- A migration that drops or rewrites data needs a sentence in the PR description saying what happens to existing rows.
- After a migration, confirm that a fresh database still works: `make db-reset`, then start the API.
