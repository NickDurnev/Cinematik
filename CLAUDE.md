# Cinematik

A web app for discovering movies and TV shows, keeping a personal library and reviews, and picking something to watch together with a partner in real time (the pair mode). Public repository `NickDurnev/Cinematik`.

**Start at `docs/README.md`.** Read its reading order before any change.

## Workspaces

npm workspaces, one `package-lock.json` at the root.

| Path | Workspace | Stack | Role |
| --- | --- | --- | --- |
| `apps/api` | `cinematik-api` | NestJS 11, Drizzle on PostgreSQL, socket.io | The authority: users, library, reviews, pairs; REST on :8080 and the `/pairs` socket namespace |
| `apps/web` | `cinematik-web` | Next.js 16, React 19, MUI 7 + Tailwind 4, React Query, Zustand | The client: calls the API and TMDB, renders |

PRs target `dev`. The maintainer merges.

## Layout

- `docs/` - architecture, local dev, data model, auth, REST and socket contracts, pairs flow, web structure, glossary, known traps. `docs/openapi.json` is generated.
- `e2e/` - the Playwright browser suite for the pair flow, the library, the reviews, the profile and an ended session (not an npm workspace). Run it with `make e2e`.
- `scripts/assert-local-db.sh` - refuses to run when `DB_HOST` is not local. The Makefile calls it.
- `scripts/check-socket-contract.sh` - checks `docs/socket-contract.md` against both apps. `make ci` runs it.
- `scripts/setup-local-env.sh` - creates the local env files from the `*.example` templates.
- `Makefile`, `docker-compose.yml` - the local stack (Postgres 16 in Docker on port 5433).
- `.claude/rules/` - the rules below. `.claude/skills/`, `.claude/agents/` - skills and the reviewer agent.
- `.mcp.json` - the Chrome DevTools MCP servers `user1` and `user2` for `run-local`.
- `local/` - specs, plans, browser profiles. Gitignored. Never commit it.

## Make targets

Run `make help` to list them.

| Target | Action |
| --- | --- |
| `make setup` | `npm ci`, local env files, start Postgres, migrate, seed Alice and Bob |
| `make db` / `make db-down` | Start / stop local Postgres |
| `make db-migrate` / `make db-seed` / `make db-reset` | Apply migrations / seed the two users / recreate the database |
| `make api` / `make web` | API on :8080 / web app on :3000, against the local stack |
| `make dev` | Postgres, API and web together (does not migrate) |
| `make openapi` | Regenerate `docs/openapi.json` from the running API |
| `make db-test` | Start the test Postgres (port 5432) |
| `make test-integration` | After the `DB_HOST` guard: start the test database, build the API, run the API integration tests. `make ci` runs it as its last step |
| `make e2e-install` | Download the Chromium build of the browser suite (once per machine) |
| `make e2e` | Browser suite in `e2e/`: builds both apps, runs the pair, library, reviews, profile and session scenarios as Alice and Bob against the test database (needs Docker; never at the same time as `make ci`). Run it for a change to the pair flow, the library, the reviews, the profile form or the session handling of the web API client |
| `make ci` | Lint (`biome ci`), script tests, typecheck, build, API unit tests, API integration tests (needs Docker). The CI checks except the browser suite (`make e2e`). Required before a PR |
| `make doctor` | react-doctor on the web files changed against `origin/dev` (fetches it first). Run it for web changes |
| `make doctor-score` | react-doctor score of the whole web app. Informational |
| `make browsers` / `make browsers-down` | Start / close the two Chrome windows (debug ports 9225, 9226) for `run-local` |
| `make browsers-reset` | Close the windows and delete both `run-local` profiles |

CI (`.github/workflows/ci.yml`) runs the same checks as `make ci`, plus the browser suite in the `e2e` job (`make e2e`). `checks` is the single status that summarises the CI run. Branch rules on `dev` and `main`: changes land through a PR, a merge needs a green `checks` and one code-owner approval, and direct or force pushes are refused. Details: [docs/local-dev.md](docs/local-dev.md#tests-and-checks).

Seeded users: `alice@example.com` and `bob@example.com`; the password is in `docs/local-dev.md`.

## Hard rules

- **Stages `local` and `test` only.** Never use `STAGE=dev` or `STAGE=prod`; their env files can name shared databases.
- **Dependencies change only when the task needs it.** Install with `npm ci`. Add a package with `npm install <pkg> -w cinematik-api|cinematik-web` (`-D` for dev). Never edit the dependency fields (`dependencies`, `devDependencies`, `overrides`) by hand, except a root `overrides` entry for a package that must exist once; never use `--force` or `--legacy-peer-deps`. Version updates come from Dependabot: no `npm update` in a task, no new major without the maintainer's decision. Details: `development-workflow` › Environment.
- **Never print or commit env files** (other than `*.example`) or any secret.
- **Docs describe how the product works.** They never list bugs or link issues. Faults go to GitHub issues; anything security-relevant goes to the maintainer privately, never into a public issue, doc, commit or PR.
- **No AI attribution** in commits or PRs.
- **Specs and plans** go in `local/specs/` and `local/plans/`. Never commit them.

## Rules

Always loaded, from `.claude/rules/`:

- `development-workflow` - the end-to-end path: context, size, API first, checks, the browser suite, `run-local`, docs, review, commit, PR.
- `architecture` - invariants no change may break.
- `commit-conventions` - Conventional Commits, scopes, what never to commit. No AI attribution.
- `pr-conventions` - PRs go to `dev`, what the body contains. No AI attribution.

Loaded only when you read or edit a file in that folder or app:

- `e2e/**`: `e2e`.
- `apps/api/**`: `api/modules`, `api/database`, `api/testing`.
- `apps/web/**`: `web/structure`, `web/components`, `web/data`, `web/forms`, `web/i18n`.

## Skills and agent

In `.claude/skills/` and `.claude/agents/`:

- `run-local` - start the stack, drive Alice and Bob in two Chrome windows, read console and network.
- `socket-event` - add or change a pairs socket event on both sides and in the contract doc.
- `add-api-module`, `add-web-component`, `db-migration` - scaffold a module, a component, a migration.
- `sync-docs` - which doc to update for which change.
- `pr-review` - review someone else's PR.
- Agent `contract-reviewer` - reviews a diff that touches the API↔web seam.
