# Architecture invariants

No change may break these. The background is in [docs/architecture.md](../../docs/architecture.md) and [docs/known-traps.md](../../docs/known-traps.md).

1. **The API is the authority.** `apps/web` never decides a pair, session, swipe or match state. It calls the API and renders the answer. See [docs/pairs-flow.md](../../docs/pairs-flow.md).
2. **REST changes state, sockets notify.** Every write is a REST call. A state event leaves the gateway (`apps/api/src/pairs/pairs.gateway.ts`) only through a `notify*` method that `PairsService` calls after its write. The gateway's own handlers emit only presence and typing. Client→server events (`join-pair`, `leave-pair`, `typing`) never change stored state.
3. **The socket contract lives in three places that must match:** the gateway, `apps/web/src/services/websocket.ts` (plus the payload types in `apps/web/src/types/websocket.ts`), and [docs/socket-contract.md](../../docs/socket-contract.md). Change all three in the same PR and run `scripts/check-socket-contract.sh`. Follow [socket-contract.md › Changing the contract](../../docs/socket-contract.md#changing-the-contract).
4. **The two apps share no code.** Payload types are written twice: API DTOs and Drizzle row types, and the web types in `apps/web/src/types/`. A REST or socket payload change updates both apps, the docs and `docs/openapi.json` in the same PR.
5. **Schema changes go through Drizzle migrations** in `apps/api/drizzle/`, generated from the module `schema.ts` files. Never alter the database by hand, never use `drizzle-kit push`, never edit a migration that is on `dev`. See [docs/data-model.md › Migrations](../../docs/data-model.md#migrations).
6. **Identity comes from the token.** REST routes get the user from the JWT through the controller guard and `@GetUser()`; the socket gets it from the handshake token in `handleConnection`. Never trust a user id sent in a body, query or event payload. See [docs/auth.md](../../docs/auth.md).
7. **The guard decides auth.** Whether a route needs a JWT is set by `@UseGuards` on the controller, not by the Swagger decorators.
8. **Local runs never reach a shared database.** Only stages `local` and `test` exist for development. The Makefile targets check `DB_HOST` with `scripts/assert-local-db.sh`; do not bypass the guard or pass `STAGE=dev` or `STAGE=prod`. See [docs/local-dev.md › Stages](../../docs/local-dev.md#stages).
9. **One browser profile is one user.** Test anything between two users (the pair mode) with two accounts in two browser profiles: Alice and Bob from `make db-seed`.
