# Local development

Everything runs on your machine: Postgres in Docker, the API and the web app as dev servers. The API never connects to a remote database in this setup.

## Requirements

- Node.js 22.14.0 (`nvm use` reads `.nvmrc`) and npm.
- Docker with Compose.
- `jq`, for `make ci`.

## First run

```bash
make setup   # npm ci, env files, start Postgres, migrate, seed Alice and Bob
make dev     # Postgres + API (:8080) + web (:3000); Ctrl-C stops the servers
```

Then open `http://localhost:3000/login` and sign in as a seeded user.

## Makefile targets

Run `make help` for the list. From the root `Makefile`:

| Target | What it does |
| --- | --- |
| `make setup` | `npm ci`, `scripts/setup-local-env.sh`, then `db`, `db-migrate`, `db-seed` |
| `make db` | Starts Postgres (`docker-compose.yml`) and waits until it is healthy |
| `make db-down` | Stops Postgres; the data volume stays |
| `make db-migrate` | Applies the Drizzle migrations (`STAGE=local npm run db:migrate` in `apps/api`) |
| `make db-seed` | Creates the confirmed users Alice and Bob; safe to repeat |
| `make db-reset` | Deletes the data volume, then `db`, `db-migrate`, `db-seed` |
| `make api` | API in watch mode (`npm run start:dev`, `STAGE=local`) on port 8080 |
| `make web` | Web app (`next dev`) on port 3000 |
| `make dev` | `db`, then `api` and `web` in parallel. It does not migrate: run `make setup` or `make db-migrate` first |
| `make openapi` | Writes `docs/openapi.json` from the running API ([api-contract.md](api-contract.md)) |
| `make db-test` | Starts the test Postgres (`apps/api/docker-compose.test.yml`, port 5432) and waits until it is healthy |
| `make test-integration` | Runs the guard on `apps/api/.env.stage.test`, runs `make db-test`, builds the API, then runs `npm run test:integration -w cinematik-api` (stage `test`). The jest global setup applies the migrations to the test database |
| `make e2e-install` | Downloads the Chromium build that the browser suite uses (`npx playwright install --no-shell chromium`). Run it once per machine |
| `make e2e` | Runs the guard on `apps/api/.env.stage.test`, runs `make db-test`, then `npm run e2e:build && npm run e2e`: builds the API and the web app, then runs the browser suite in `e2e/` (see [Browser suite](#browser-suite)). Restores `apps/api/generated/i18n.generated.ts` when it was clean before the run |
| `make ci` | `npx biome ci .`, the script tests (`scripts/check-socket-contract.sh`, `scripts/test-assert-local-db.sh`, `scripts/test-ci-changed-paths.sh`, `scripts/test-ci-gate.sh`, `node --test scripts/test-doctor-gates.mjs`, `scripts/test-check-single-copy.sh`), the single-copy check (`scripts/check-single-copy.sh`), `npm run typecheck`, `npm run build`, `npm test` (API unit tests), `make test-integration` (API integration tests, last). It needs Docker for the test database. The CI checks except the browser suite (`make e2e`). Run it before a PR |
| `make doctor` | Fetches `origin/dev`, then runs react-doctor on the web files changed against it |
| `make doctor-score` | Shows the react-doctor score of the whole web app. No gate |
| `make browsers` | Opens two Chrome windows on `/login` with debug ports 9225 (`user1`) and 9226 (`user2`) and profiles in `local/browser-profiles/`; skips a port already in use |
| `make browsers-down` / `make browsers-reset` | Closes only those two windows / also deletes both profiles |

`db-migrate`, `db-seed`, `db-reset`, `api` and `dev` first run the guard `scripts/assert-local-db.sh` on `apps/api/.env.stage.local`; `test-integration` and `e2e` run it on `apps/api/.env.stage.test`. The guard resolves `DB_HOST` from the file with the same `dotenv` package the API uses, and also checks a `DB_HOST` set in your shell. Anything but `localhost` or `127.0.0.1` stops the target. The file names are fixed in the `Makefile`. `GUARD_TEST_ENV_FILE=<file>` (only to test the guard) adds one more file to check; the real file is always checked too.

## Stages

The API picks its env file from `STAGE`: `.env.stage.${STAGE}`, in `apps/api`.

| Stage | Env file | Database | Used by |
| --- | --- | --- | --- |
| `local` | `apps/api/.env.stage.local` | Docker Postgres on port 5433 (`docker-compose.yml`) | the `make` targets `db-migrate`, `db-seed`, `db-reset`, `api` and `dev` (and `setup` through them); the default of `drizzle.config.ts` and of every API script that sets no other stage (`start:dev`, `start:debug`, `db:migrate`, `test:watch`, `test:cov`, `test:debug`) |
| `test` | `apps/api/.env.stage.test` (created by `make setup` from the `.example` file) | Docker Postgres on port 5432 (`apps/api/docker-compose.test.yml`) | the API scripts `test` (`npm test`, also run by `make ci`), `test:integration` (through `make test-integration`; the CI `api` job runs it directly after the guard) and `test:integration:watch`; the browser suite (`make e2e`, and the CI `e2e` job), which prepares the database with `db:e2e:prepare` |

**Never use the stages `dev` or `prod`.** They are not local stages, and their env files can name shared databases. The API scripts `start` and `start:prod` set `STAGE=prod`; do not run them locally.

## Env files

`scripts/setup-local-env.sh` (run by `make setup`) creates the three local env files from the tracked templates. It never overwrites an existing file and never prints a value.

| File | Template | Notes |
| --- | --- | --- |
| `apps/api/.env.stage.local` | `apps/api/.env.stage.local.example` | `JWT_SECRET` is set to a random value. `TMDB_API_KEY` is copied from another API or web env file when one exists; otherwise fill it in. `TMDB_BASE_URL` is optional and defaults to `https://api.themoviedb.org/3`. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are optional: the OAuth client id and client secret of the Google sign-in; when either is empty, `POST /auth/social` answers 503 |
| `apps/api/.env.stage.test` | `apps/api/.env.stage.test.example` | Points at the test Postgres on `localhost:5432`. The values are dummies: no real TMDB key is needed, because the integration tests use fakes for e-mail, TMDB and the Google token check. The jest global setup refuses to run unless `DB_HOST` is local and `DB_NAME` ends with `_test` |
| `apps/web/.env.local` | `apps/web/.env.local.example` | API and app URLs on localhost. `NEXT_PUBLIC_IMDB_API_KEY` comes from `apps/web/.env` when it exists; otherwise the script writes the TMDB key it finds in the other env files, or an empty line to fill in |

The env files are gitignored. Do not commit them and do not print them.

The test database port is set twice: `DB_PORT` in `apps/api/.env.stage.test` and the port mapping in `apps/api/docker-compose.test.yml`. To change the port, edit both.

`DATABASE_SSL_CA` is not needed locally. The API and drizzle-kit connect without SSL only when `DB_HOST` is `localhost` or `127.0.0.1` and `STAGE` is not `prod`. For any other target the CA is required: without it the config check fails at startup.

## Ports and URLs

| What | Where |
| --- | --- |
| Web app | `http://localhost:3000` |
| API | `http://localhost:8080` |
| Swagger UI | `http://localhost:8080/api` (JSON at `/api-json`) |
| Socket namespace | `http://localhost:8080/pairs` |
| Local Postgres | `localhost:5433`, container `cinematik-local-db`, database `cinematik_local`, user `cinematik` |
| Test Postgres | `127.0.0.1:5432`, container `cinematik-test-db`, database `cinematik_test` |
| Browser suite: web app | `http://localhost:3100` (built app, `next start`) |
| Browser suite: API | `http://localhost:8090` |
| Browser suite: TMDB stub | `http://localhost:8091` |

A SQL shell on the local database: `docker exec -it cinematik-local-db psql -U cinematik -d cinematik_local`.

## Seeded users

`make db-seed` runs `apps/api/scripts/seed-local.ts`. It refuses to run unless `STAGE` is `local`, `DB_HOST` is local and `DB_NAME` is `cinematik_local`. Both users have a confirmed e-mail. These credentials exist in the local database only.

| Name | E-mail | Password |
| --- | --- | --- |
| Alice | `alice@example.com` | `Password123` |
| Bob | `bob@example.com` | `Password123` |

To use both at the same time (pair mode), sign them in from two browser profiles. The session lives in cookies on `localhost:3000`, so two tabs of one profile share one user.

## Local limits

- **E-mail.** `RESEND_API_KEY` in the local env file is a placeholder, so the Resend send step fails. Sign-up creates the user but no confirmation e-mail arrives; the account stays unconfirmed and `POST /auth/signin` refuses it. Forgot password and a profile e-mail change fail at the send step too. Use the seeded users.
- **TMDB.** Catalogue pages in the web app need `NEXT_PUBLIC_IMDB_API_KEY`. The pair mode needs `TMDB_API_KEY` in the API env file; without it `GET /pairs/sessions/:sessionId/next` returns `null` and the swipe screen shows "no more content".
- **Google sign-in.** The API needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (the client id and client secret of one OAuth client of type "Web application") in its env file; the example leaves them empty, so `POST /auth/social` answers 503. The API exchanges the sign-in code with Google, so the client secret stays on the API. The web app shows the Google button only when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (the same OAuth client id) is set in `apps/web/.env.local`; `apps/web/.env.local.example` leaves it out, so the login and sign-up pages show no Google button. The OAuth client must list `http://localhost:3000` as an authorized JavaScript origin. The browser suite builds the web app without a client id.

## Dependencies

`make setup` installs with `npm ci` from the root `package-lock.json`. To add a package:

```bash
npm install <package> -w cinematik-web   # or -w cinematik-api; add -D for a dev dependency
make ci                                  # includes the single-copy check
```

A repo-wide dev tool goes to the root with `npm install -D <package>` (no `-w`). A new workspace lives under `apps/*` or `packages/*` (the root `workspaces` globs) and gets its packages with `-w <its name>`.

Commit `package.json` and `package-lock.json` together in a `build(deps)` commit. The dependency fields (`dependencies`, `devDependencies`, `overrides`) are never edited by hand; scripts and config in `package.json` are. The one exception is a root `overrides` entry, written by hand only to make a package that must exist once resolve to one copy, with the reason in the PR, followed by `npm install`. Never use `--force` or `--legacy-peer-deps`.

Dependabot (`.github/dependabot.yml`) opens weekly PRs to `dev`: npm minor and patch updates in one group per dependency type, and GitHub Actions updates in one group. It holds the listed majors, the minors of the listed `0.x` packages, all updates of `@biomejs/biome`, `react-doctor`, `socket.io`, `socket.io-client` and `dotenv`, and the `millionco/react-doctor` action. These move only by the maintainer's decision.

## Tests and checks

| Command | What it runs |
| --- | --- |
| `make ci` | Lint, script tests, typecheck, build, API unit tests, API integration tests (the CI checks except the browser suite; needs Docker) |
| `make doctor` | react-doctor on the web files changed against `origin/dev`: fails on a new error or a PR score below 85 |
| `npm test` | API unit tests (`apps/api/test/unit/`, `STAGE=test`) |
| `make test-integration` | API integration tests in `apps/api/test/integration/`: starts the test database, builds the API, runs the suite. `make ci` runs it as its last step |
| `make e2e` | The browser suite in `e2e/`: builds both apps, starts the servers, drives Alice and Bob in two browser contexts. Uses the test database, like `make test-integration` |
| `scripts/check-socket-contract.sh` | Socket event names in [socket-contract.md](socket-contract.md) against the code |
| `scripts/check-single-copy.sh` | Checks that packages that must exist once are installed once, from `package-lock.json` |
| `npm run lint`, `npm run format` | Biome lint and format check |

The pre-commit hook runs `biome check --write` on staged JS and TS files; the commit-msg hook runs commitlint.

### Browser suite

`make e2e` runs the Playwright suite in `e2e/` (the folder is not an npm workspace; `@playwright/test` is a root dev dependency). Run `make e2e-install` once first.

- **What it covers.** `smoke` checks that Alice and Bob can sign in. The pair mode between two users: `pairs-main` (request, accept, session, filters, swipes, match, end), `pairs-presence` (presence, a lost connection, presence only between pair partners: Carol, who has no pair, gets no presence of Alice and Bob, a sign-out: Bob sees Alice offline, then online after she signs in again in the same tab, and a refused refresh token: Alice's tab opens the login page and Bob sees her offline) and `pairs-no-match` (no match, the session read again when the pair opens). Every pair scenario uses one browser context per user, each with its own cookies: Alice and Bob, and Carol in one presence scenario. The library: `library` (Alice adds a movie and a TV show, one with missing TMDB data, checks the genres on the gallery cards, opens the titles from the gallery, changes the category and returns to the galleries through the app navigation, and removes them). The reviews: `reviews` (Alice sends a review in one tab, then a second one in another tab of the same context; the second tab shows the error toast and the stored review, without a reload, and Alice then edits and deletes the review in that tab). The profile: `profile` (Alice types a new password; the profile form asks for the current password, shows the API message for a wrong one and keeps her signed in, saves with the right one; the password fields are empty again and a name change saves, also after the current password field hid again; Alice signs out and signs in with the new password). The session: `session` (Alice's access token is refused and she has no refresh token; while the answer to `GET /profile` is held, a title page keeps the library controls disabled, says that the library is not available and sends the refused request only once; when the answer arrives, the app opens the login page, and she signs in again from that page).
- **Servers.** Playwright (`e2e/playwright.config.ts`) starts the TMDB stub (`e2e/tmdb-stub.mjs`, port 8091), the built API (`node dist/src/main.js`, stage `test`, port 8090, `TMDB_BASE_URL` pointing at the stub, `CLIENT_APP_BASE_URL` set to the web origin) and the built web app (`next start`, port 3100). `npm run e2e:build` builds both apps first, with the web variables for these ports.
- **Database.** The suite uses the test database. Each test calls `resetDb` (`e2e/helpers/db.ts`), which runs `npm run db:e2e:prepare -w cinematik-api` (`apps/api/scripts/prepare-e2e-db.ts`): it empties every table and creates the confirmed users Alice and Bob (`Password123`); `resetDb({ withCarol: true })` also creates Carol (`carol@example.com`, same password), who has no pair. The script refuses unless `STAGE` is `test` and the database is local with a name ending in `_test`. The integration tests use the same database: never run `make e2e` and `make test-integration` (or `make ci`) at the same time.
- **Isolation.** One worker, tests in order. The fixtures (`e2e/helpers/fixtures.ts`) block `api.themoviedb.org` and `image.tmdb.org`, and fail a test that sends any other request to a host that is not local. The web app reads TMDB from the browser; a test that opens a title page calls `serveTitlePages` (`e2e/helpers/tmdb-pages.ts`), which answers `api.themoviedb.org/3` inside the browser context with fixed JSON for two titles (404 for any other path). `image.tmdb.org` stays blocked.
- **Browser.** Chromium only (`channel: "chromium"`). Failures keep a trace and a screenshot in `e2e/test-results/`; the HTML report is in `e2e/playwright-report/`. Both folders are gitignored.
- **Rules for the suite:** [.claude/rules/e2e.md](../.claude/rules/e2e.md).

### What CI runs

The workflow `CI` (`.github/workflows/ci.yml`) runs on PRs to `dev` and `main` and on pushes to `dev`. The `changes` job sorts the paths changed by the PR (or by the push to `dev`) into groups. If it cannot compute the diff, it sets every group. The group `e2e` is the folder `e2e/`. The group `shared` is the root `package.json`, `package-lock.json`, `biome.json`, `.nvmrc`, `Makefile`, `.github/workflows/`, `scripts/` and `packages/`.

| Job | When it runs | What it runs |
| --- | --- | --- |
| `changes` | Always | Sorts the changed paths into `api`, `web`, `shared` and `e2e` |
| `lint` | Always | `npx biome ci .` |
| `api` | `api` or `shared` paths changed | API typecheck, API build, `npm test`, API integration tests against a Postgres service container (port 5432, stage `test`) |
| `web` | `web` or `shared` paths changed | Web typecheck, web build |
| `e2e` | `api`, `web`, `shared` or `e2e` paths changed | The browser suite: Postgres service container (port 5432, stage `test`), Playwright Chromium, `npm run e2e:build`, `npm run e2e`. On failure it uploads `e2e/test-results` and `e2e/playwright-report` as the artifact `e2e-report-<run attempt>` (7 days) |
| `repo` | Always | The script tests and the single-copy check listed under `make ci` |
| `react-doctor` | PRs to `dev` only, `web` or `shared` paths changed | react-doctor on the changed web files, with the score floor |
| `checks` | Always | Reads the other jobs. `changes`, `lint` and `repo` must pass; `api`, `web`, `e2e` and `react-doctor` may be skipped; any failure fails it |

`make ci` does not run the browser suite; run `make e2e` for it (CI runs it in the `e2e` job). `checks` is the single status that summarises the CI run. Read the log of a failing job to find the cause.

### Branch rules

`dev` and `main` are protected:

- Every change lands through a pull request. Direct pushes, force pushes and branch deletion are refused.
- A merge needs the `checks` status to be green.
- A merge needs one approval from a code owner (`.github/CODEOWNERS`); a new push dismisses earlier approvals. Repository admins can merge without the approval.

### react-doctor

react-doctor scans the web app for React problems. `make doctor` compares with `origin/dev`, fails on new errors, and fails when the PR score is below `config.doctorMinScore` (85) in `apps/web/package.json`. react-doctor is a dev dependency of `apps/web`; its version is in `apps/web/package.json`. `make doctor` and `make doctor-score` run the installed copy (`npx --no-install react-doctor`), and the CI `react-doctor` job uses the same installed version. If no React file changed, or the score is unavailable, `make doctor` passes and prints a warning.

## Stopping

Ctrl-C stops `make dev`. `make db-down` stops Postgres and keeps the data. `make db-reset` starts from an empty database.
