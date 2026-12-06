# Cinematik API

NestJS REST and Socket.IO API for Cinematik, a movie-matching app. Users sign up, pair with a friend and swipe movies together in a shared session.

Stack: NestJS, Drizzle ORM, PostgreSQL, Passport-JWT, Socket.IO, nestjs-i18n, Zod, Resend (email).

## Run it

Run all commands from the repository root. The API needs Node 22.14.0 and Docker.

```bash
make setup   # install packages, create local env files, start Postgres, migrate, seed
make dev     # API on :8080 and web on :3000 against the local database
```

The `start:dev` script and an unset `STAGE` use stage `local` (Docker Postgres on port 5433). Local work uses only the stages `local` and `test`; deploys set `STAGE=prod` themselves.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run start:dev` | Watch mode, stage `local` |
| `npm run build` | Compile to `dist/` |
| `npm run test` | Unit tests |
| `npm run test:integration` | Integration tests, stage `test` (Postgres on port 5432); run them with `make test-integration` from the root |
| `npm run lint` | Biome lint |

Packages install once from the repository root with `npm ci`.

## Documentation

Read [docs/README.md](../../docs/README.md) first. It links to the architecture, local setup, data model, auth, REST contract and socket contract. Swagger runs on the API at `/api`, and `docs/openapi.json` holds the generated OpenAPI document.
