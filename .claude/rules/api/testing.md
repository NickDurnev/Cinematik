---
paths:
  - "apps/api/**"
---

# API tests

Applies to `apps/api`. Commands are in [docs/local-dev.md › Tests and checks](../../../docs/local-dev.md#tests-and-checks).

## What to test

- A change to API behaviour (a route, a service rule, a repository query, a socket notification) adds or updates a unit test in the same PR. Write the failing test first when you fix a fault or add a rule.
- `apps/web` has no test runner yet. Verify web changes with `make ci` and the `run-local` skill.

## Unit tests

- Files are `*.spec.ts` next to the code (`testRegex` in the `jest` block of `apps/api/package.json`). They mock every dependency and never touch a database.
- Run all of them with `npm test` (root) or one file with `npm test -w cinematik-api -- reviews.service`.
- Build the module under test with `Test.createTestingModule` and provide mocks with `useValue`. Patterns to copy:

| Layer | Example | What it shows |
| --- | --- | --- |
| Controller | `apps/api/src/movies/movies.controller.spec.ts` | `overrideGuard(AuthGuard())` that sets `request.user`; service mock |
| Service | `apps/api/src/reviews/reviews.service.spec.ts` | repository mock, `I18nService` mock |
| Repository | `apps/api/src/reviews/reviews.repository.spec.ts` | `DATABASE_CONNECTION` mock with chained `select().from()...` |
| Pure function | `apps/api/src/database/ssl.spec.ts` | no Nest module at all |

- Code that calls `I18nContext.current()` needs `jest.mock("nestjs-i18n", ...)` at the top of the spec, returning `{ lang: "en" }`. Copy the block from `reviews.repository.spec.ts`. The `I18nService` mock returns the key, so assert on keys, not on translated text.
- Name tests `should <result> when <condition>` inside `describe("<Class>")` / `describe("<method>")`.
- Set mock return values before the call, assert the arguments the mock received, and reset mocks between tests (`jest.clearAllMocks()` in `afterEach`).
- Cover the error path of each method you change (not found, forbidden, bad request), not only the success path.
- Type mock data with the row types (`Review`, `User`) so a schema change breaks the test at compile time.

## Integration tests

- Files are `apps/api/test/**/*.e2e-spec.ts`, config `apps/api/test/jest-e2e.json`, helpers in `apps/api/test/helpers/`.
- Run them with `make test-integration`. It checks `DB_HOST` in `apps/api/.env.stage.test` with `scripts/assert-local-db.sh`, starts the test database (`make db-test`), builds the API and runs the suite. `make setup` creates the env file. Never run the npm script first or without the guard.
- To run one file, run `npm run test:integration -w cinematik-api -- <name>`, only after a guarded `make test-integration` run in the same session.
- The jest `globalSetup` (`apps/api/test/global-setup.ts`) loads stage `test`, refuses unless `DB_HOST` is local and `DB_NAME` ends with `_test`, and applies the Drizzle migrations. The suite runs serially (`maxWorkers: 1`). They use `STAGE=test` only. Never point them at another stage.
- A file starts with `await resetDatabase()` and `createTestApp()` in `beforeAll`, and closes the app in `afterAll`. Create users with `AuthHelper.createConfirmedUser()`. Patterns: `apps/api/test/harness/harness.e2e-spec.ts`, `apps/api/test/reviews/reviews.e2e-spec.ts`.
- `createTestApp()` replaces the e-mail and TMDB services with `FakeEmailService` and `FakeTmdbService` (`helpers/fakes.ts`). A test never calls Resend or TMDB. Build test data with `helpers/test-data.factory.ts`.
- A change to a route's behaviour adds or updates an integration test in the same PR.
- A test asserts the documented behaviour. When a known fault is not fixed in the same change, mark the test `it.failing` and put the issue URL in a comment on the line above. Example: `apps/api/test/profile/profile.e2e-spec.ts`.
- `make ci` runs them as its last step, and the CI `api` job runs them against a Postgres service container. Report the pass/fail counts in the PR when you change a route's behaviour.
