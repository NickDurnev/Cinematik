# Data model

PostgreSQL, accessed through Drizzle ORM. The schema source is the `schema.ts` file of each API module; `apps/api/drizzle.config.ts` reads `./src/**/schema.ts`. Every table has a `uuid` primary key `id` with a random default. Columns are snake_case in the database and in the TypeScript row types (`typeof table.$inferSelect`).

`timestamps` (`apps/api/src/utils/columns.ts`) adds `created_at` and `updated_at` (default now; `updated_at` is set again by Drizzle on update).

## Tables

| Table | Schema file | Columns (besides `id`) | Relations and constraints |
| --- | --- | --- | --- |
| `users` | `apps/api/src/auth/schema.ts` | `name` varchar(255), `email` varchar(255) unique, `password` varchar(255) nullable (bcrypt hash; null for accounts created by social login), `picture` text, `email_confirmed` boolean default false, `email_confirmed_once` boolean not null default false (the e-mail address of the account was confirmed at least one time: set when an e-mail is confirmed and when Google sign-in creates the account, never reset; internal, not in any API response), timestamps | — |
| `user_tokens` | `apps/api/src/auth/schema.ts` | `user_id`, `token` varchar(255) unique, `type` enum `user_token_type` (`email_confirmation`, `reset_password`), `expires_at`, `used` text default `"false"`, timestamps | `user_id` → `users.id`, on delete cascade |
| `movies` | `apps/api/src/movies/schema.ts` | `user_id`, `idb_id` integer (the TMDB id), `media_type` enum `media_type` (`movie`, `tv`; default `movie`; the enum of `apps/api/src/pairs/schema.ts`), `poster_path`, `category` enum `category` (`favorites`, `watched`), `title`, `vote_average` numeric (read as a number through `numericNumber` in `apps/api/src/utils/columns.ts`), `genres` jsonb `{ id, name }[]`, `release_date` varchar(10), `tagline`, `runtime`, `budget`, `overview` text, timestamps | `user_id` → `users.id`, cascade; index (`user_id`, `category`); unique (`user_id`, `media_type`, `idb_id`) |
| `reviews` | `apps/api/src/reviews/schema.ts` | `user_id`, `text` text, `rating` varchar(5), timestamps | `user_id` → `users.id`, cascade; unique (`user_id`): one review per user |
| `pair_requests` | `apps/api/src/pairs/schema.ts` | `requester_id`, `requested_id`, `status` enum `pair_request_status` (`pending`, `accepted`, `rejected`) default `pending`, `expires_at`, timestamps | both ids → `users.id`, cascade; indexes (`requested_id`, `status`) and (`requester_id`) |
| `pairs` | `apps/api/src/pairs/schema.ts` | `user1_id` (the smaller of the two user ids), `user2_id` (the larger), `created_at`; `createPair` in `apps/api/src/pairs/pairs.repository.ts` sorts them | both → `users.id`, cascade; unique (`user1_id`, `user2_id`) |
| `pair_sessions` | `apps/api/src/pairs/schema.ts` | `pair_id`, `created_by_user_id`, `media_type` enum `media_type` (`movie`, `tv`), `status` enum `session_status` (`filter_pending`, `active`, `completed`) default `filter_pending`, `filters_proposed_at`, `filters_accepted_at`, `ended_at`, timestamps | `pair_id` → `pairs.id`, `created_by_user_id` → `users.id`, cascade; index (`pair_id`, `status`) |
| `session_filters` | `apps/api/src/pairs/schema.ts` | `session_id` unique, `year_min`, `year_max` integer, `genre_ids` integer[], timestamps | `session_id` → `pair_sessions.id`, cascade; one row per session |
| `swipes` | `apps/api/src/pairs/schema.ts` | `session_id`, `user_id`, `tmdb_id` integer, `media_type`, `direction` enum `swipe_direction` (`left`, `right`), `created_at` | `session_id` → `pair_sessions.id`, `user_id` → `users.id`, cascade; unique (`session_id`, `user_id`, `tmdb_id`); index (`created_at`) |
| `pair_matches` | `apps/api/src/pairs/schema.ts` | `pair_id`, `session_id`, `tmdb_id`, `media_type`, `title` varchar(255), `poster_path`, `overview` varchar(1000), `matched_at`, `marked_watched` boolean default false | `pair_id` → `pairs.id`, `session_id` → `pair_sessions.id`, cascade; index (`pair_id`, `media_type`, `marked_watched`); unique (`session_id`, `tmdb_id`) |
| `session_deck` | `apps/api/src/pairs/schema.ts` | `session_id`, `position` integer, `source_page` integer (the TMDB discover page the title came from), `tmdb_id` integer, `title` varchar(255), `poster_path` varchar(255), `overview` varchar(1000), `vote_average` double precision, `release_date` varchar(10) (movie release date or TV first air date), timestamps | `session_id` → `pair_sessions.id`, cascade; unique (`session_id`, `position`) and (`session_id`, `tmdb_id`); the stored title sequence that both partners of a session read |

The schema files also declare Drizzle `relations(...)` (for example `pairs` → `user1`, `user2`, `sessions`, `matches`). The repositories use the query builder (`select().from().where()`), not `db.query`. The Drizzle instance in `apps/api/src/database/drizzle.provider.ts` registers only the `auth` schema for relational queries.

Movie and TV metadata is not stored, except the copies in `movies` (the user's library), `pair_matches` and `session_deck` (the deck of a pair session). Everything else comes from TMDB at request time.

## Which module owns which table

| Module | Repository | Tables |
| --- | --- | --- |
| auth | `apps/api/src/auth/user.repository.ts` | `users`, `user_tokens` |
| profile | `apps/api/src/profile/profile.repository.ts` | `users` (read, update, delete, search) |
| movies | `apps/api/src/movies/movies.repository.ts` | `movies` |
| reviews | `apps/api/src/reviews/reviews.repository.ts` | `reviews` |
| pairs | `apps/api/src/pairs/pairs.repository.ts` | the seven pair tables, plus a `users` lookup by name or e-mail |

Each repository receives the Drizzle instance through the `DATABASE_CONNECTION` token (`apps/api/src/database/database.connection.ts`, provided by `DatabaseModule`).

## Migrations

- SQL migrations are in `apps/api/drizzle/`; the order is the journal `apps/api/drizzle/meta/_journal.json`, not the file names.
- Apply them locally with `make db-migrate` (it runs `npm run db:migrate`, which is `drizzle-kit migrate`, with `STAGE=local`).
- To change the schema: edit the module's `schema.ts`, then generate a migration from `apps/api` with `STAGE=local npx drizzle-kit generate`, review the SQL, apply it with `make db-migrate`. The API `package.json` has no script for `generate`.
- `drizzle.config.ts` loads `.env.stage.${STAGE}` (default `local`) relative to the current directory, so run drizzle-kit from `apps/api`.
- `apps/api/drizzle/schema.ts` and `apps/api/drizzle/relations.ts` are an older introspection output with only `reviews` and `users`. drizzle-kit does not read them.
