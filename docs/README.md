# Docs

Product and development docs for the Cinematik monorepo: `apps/api` (NestJS API) and `apps/web` (Next.js web app). They describe the code on `dev` and explain contracts, data flow and where things live. For details, read the code they point to.

## Reading order

Read 1–3 before any change. Then read the docs for the area you touch.

1. [architecture.md](architecture.md): the two apps, the rules that hold everywhere, how a request and a socket event travel, the API module map, the web layers.
2. [local-dev.md](local-dev.md): setup, Makefile targets, stages, env files, ports, seeded users, local limits, tests.
3. [known-traps.md](known-traps.md): things that surprise a developer here.
4. [glossary.md](glossary.md): domain terms (pair, session, swipe, match, …).
5. [data-model.md](data-model.md): tables, relations, which module owns which table, migrations.
6. [auth.md](auth.md): tokens, the auth routes, guards, how the web app holds the session.
7. [api-contract.md](api-contract.md): every REST route with auth and purpose; Swagger and `docs/openapi.json`.
8. [socket-contract.md](socket-contract.md): the `/pairs` namespace, rooms and every socket event.
9. [pairs-flow.md](pairs-flow.md): the pair mode end to end, with the REST call and socket event at each step.
10. [web-structure.md](web-structure.md): routes, providers, services and hooks, stores, i18n, theming.

`docs/openapi.json` is the generated OpenAPI document of the API.

## By task

| Task | Read |
| --- | --- |
| Run the app locally | local-dev, known-traps |
| Add or change a REST route | architecture, api-contract, auth; then `make openapi` |
| Add or change a socket event | socket-contract › Changing the contract, pairs-flow |
| Change the pair mode | pairs-flow, socket-contract, data-model |
| Change a table | data-model › Migrations |
| Change login, tokens or guards | auth |
| Add a page or component | web-structure |
| Add a translation | web-structure › i18n, architecture (API i18n) |

## Keeping docs true

- Change the docs in the same change set as the code.
- `scripts/check-socket-contract.sh` checks the event names in `docs/socket-contract.md` against both apps; `make ci` runs it.
- After a REST change, regenerate `docs/openapi.json` with `make openapi` and update the route table in `api-contract.md`.
- Every value here (routes, events, ports, file paths) comes from the code. If the code and a doc disagree, the code wins: fix the doc. If the code looks wrong, open a GitHub issue; do not describe faults in these docs.
- Paths are relative to the repository root and written in backticks. Links between docs are relative.
