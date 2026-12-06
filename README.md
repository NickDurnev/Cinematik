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

## Requirements

- Node.js 22.14.0 (`nvm use` reads `.nvmrc`)
- npm (workspaces; one `package-lock.json` at the root)
- Docker, for the API integration tests

## Setup

```bash
npm ci
```

Environment files are not tracked. Create them from the examples:

| File | Based on | Used by |
|------|----------|---------|
| `apps/api/.env.stage.dev` | `apps/api/.env.example` | API, `STAGE=dev` |
| `apps/api/.env.stage.test` | `apps/api/.env.example` | API tests, `STAGE=test` |
| `apps/web/.env` | `apps/web/.env.example` | web app |

> **Do not point `apps/api/.env.stage.dev` at a shared or production
> database.** `npm run dev:api` connects to whatever that file names. Use a
> database of your own.

## Commands

Run these from the repository root.

| Command | What it does |
|---------|--------------|
| `npm run dev:web` | Start the web app in development mode |
| `npm run dev:api` | Start the API in watch mode (`STAGE=dev`) |
| `npm run build` | Build both apps |
| `npm run lint` | Biome lint in both apps |
| `npm run format` | Biome format check for the whole repo |
| `npm run typecheck` | TypeScript check in both apps |
| `npm test` | API unit tests |
| `npm run test:integration -w cinematik-api` | API integration tests (start Postgres first with `npm run db:test:start -w cinematik-api`) |

Any workspace script can be run with `-w`, for example
`npm run build -w cinematik-web`.

Known state: `npm run lint` and `npm run format` report existing findings and
exit non-zero, and most API integration tests fail because the database
module requires SSL, which the local test Postgres does not offer.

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
  and are checked by commitlint. Suggested scopes: `api`, `web`, `repo`,
  `deps`.
- A pre-commit hook runs `biome check --write` on staged JS/TS files
  (format, safe lint fixes, import order).
