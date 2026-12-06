# Cinematik

Cinematik is a web app for discovering movies and shows, keeping personal
lists and reviews, and picking something to watch together with a partner in
real time.

This monorepo holds the whole product:

| Path | What it is |
|------|------------|
| `apps/api` | NestJS API (Drizzle, PostgreSQL, socket.io) |
| `apps/web` | Next.js web app |

It replaces the separate `Cinematik-API` and `Cinematik-SSR` repositories;
their full history lives on under `apps/api` and `apps/web`.
