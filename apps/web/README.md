# Cinematik Web

Next.js web app for Cinematik, a movie-matching app. Users log in, pair with a friend and swipe movies together in real time.

Stack: Next.js (App Router), React, TypeScript, MUI, TanStack Query, Zustand, next-auth, next-intl, Socket.IO client, Zod.

## Run it

Run all commands from the repository root. The app needs Node 22.14.0 and Docker.

```bash
make setup     # install packages, create local env files, start Postgres, migrate, seed
make dev       # API on :8080 and web on :3000 against the local database
make browsers  # two Chrome windows for two users (debug ports 9225 and 9226)
```

Seeded users: `alice@example.com` and `bob@example.com`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Production server |
| `npm run lint` | Biome lint |

Packages install once from the repository root with `npm ci`.

## Documentation

Read [docs/README.md](../../docs/README.md) first. See `docs/web-structure.md` for routes, providers, services, stores, i18n and theming.
