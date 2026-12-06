---
paths:
  - "apps/api/**"
---

# API tests

Applies to `apps/api`. Commands are in [docs/local-dev.md › Tests and checks](../../../docs/local-dev.md#tests-and-checks).

## What to test

- A change to API behaviour (a route, a service rule, a repository query, a socket notification) adds or updates a unit test in the same PR. Write the failing test first when you fix a fault or add a rule.
- `apps/web` has no test runner. Do not add one: dependencies are frozen. Verify web changes with `make ci` and the `run-local` skill.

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
- They need the test database (Docker, port 5432) and `apps/api/.env.stage.test`: `npm run db:test:start -w cinematik-api`, then `make test-integration`. The target checks `DB_HOST` in `apps/api/.env.stage.test` with `scripts/assert-local-db.sh` first. Never run the npm script directly.
- They use `STAGE=test` only. Never point them at another stage.
- `make ci` does not run them. Run them when you change a route's behaviour, and report the pass/fail counts in the PR.
