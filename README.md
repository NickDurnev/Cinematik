# Cinematik

Cinematik is a web app for discovering movies and shows, keeping personal
lists and reviews, and picking something to watch together with a partner in
real time.

This monorepo holds the whole product:

| Path | Workspace | What it is |
|------|-----------|------------|
| `apps/api` | `cinematik-api` | NestJS API (Drizzle, PostgreSQL, socket.io) |
| `apps/web` | `cinematik-web` | Next.js web app |

It replaces the separate `Cinematik-API` and `Cinematik-SSR` repositories;
their full history lives on under `apps/api` and `apps/web`. Tags from the
old repositories carry a prefix (`api-v0.1.1`, `web-v0.1.1`).

## Docs

Start at [docs/README.md](docs/README.md): architecture, local development,
data model, auth, the REST and socket contracts, the pair mode and the web
app structure.

## Requirements

- Node.js 22.14.0 (`nvm use` reads `.nvmrc`)
- npm (workspaces; one `package-lock.json` at the root)
- Docker, for the local and test Postgres
- `jq`, for `make ci`

## Commands

Run `make help` for every target. The everyday commands, from the
repository root:

| Command | What it does |
|---------|--------------|
| `make setup` | Install dependencies, create the local env files, start Postgres, migrate, seed two users |
| `make dev` | Start Postgres, the API on port 8080 and the web app on port 3000 |
| `make ci` | Lint, script tests, typecheck, build and API unit tests, the same checks as CI (run before a PR) |
| `make doctor` | react-doctor on the changed web files against `origin/dev` (run for web changes) |

The API runs only against the local Docker database (stage `local`). Details,
seeded users and local limits are in [docs/local-dev.md](docs/local-dev.md).

## Dependencies are frozen for now

`package-lock.json` was assembled from the lockfiles of the two old
repositories so that every package kept its exact version: the web tree sits
in the root `node_modules`, the API tree in `apps/api/node_modules`.

Until the lockfile is regenerated in the planned dependency refresh, **do not
run `npm install <package>`, `npm update` or `npm dedupe`**. npm would move
part of the API tree to the root and split packages that must stay together
(for example `@nestjs/common` and `class-validator`). `npm ci` is safe.

## Conventions

- Branches: work goes to `dev` and is released to `main`. Until deployment
  moves to this repository, production still runs from the old repositories.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/)
  and are checked by commitlint (header and body lines up to 100
  characters). Scopes: `api`, `web`, `repo`, `deps`, `docs`.
- A pre-commit hook runs `biome check --write` on staged JS/TS files
  (format, safe lint fixes, import order).
