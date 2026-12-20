# Architecture

Cinematik is an npm-workspaces monorepo with two apps. The web app talks to the API over REST and socket.io, and to TMDB directly for catalogue data. The API owns all user data in PostgreSQL.

```
            REST (axios, Bearer JWT)                 SQL (Drizzle, pg Pool)
 apps/web ─────────────────────────────▶ apps/api ─────────────────────▶ PostgreSQL
 Next.js   ◀──── socket.io /pairs ─────  NestJS                          (local: Docker, 5433)
 :3000                                   :8080  ──── HTTPS ───▶ TMDB (pair mode)
    │                                           ──── HTTPS ───▶ Resend (e-mail)
    └──────── HTTPS (axios, api_key) ─────────────────────────▶ TMDB (browse, search, details)
```

| App | Workspace | Stack |
| --- | --- | --- |
| `apps/api` | `cinematik-api` | NestJS 11, Drizzle ORM on `pg`, Passport JWT, socket.io (`@nestjs/websockets`), nestjs-i18n, `@nestjs/schedule`, Swagger |
| `apps/web` | `cinematik-web` | Next.js 16 app router, React 19, MUI 7 with Emotion, Tailwind CSS 4, TanStack Query and Form, Zustand, next-intl, next-auth (Google only), socket.io-client |

## Rules that hold everywhere

- **The API is the authority.** The web app never decides a pair, session or match state; it asks the API and renders the answer.
- **REST changes state, sockets notify.** Every write is a REST call. The socket carries notifications after the write, plus presence and typing. See [socket-contract.md](socket-contract.md).
- **Schema changes go through Drizzle migrations** in `apps/api/drizzle/`. See [data-model.md](data-model.md).
- **The two apps share no code.** Payload types are written twice: the API's Drizzle row types and DTOs, and the web's types in `apps/web/src/types/`. A contract change touches both apps and the docs.

## How a REST request travels

1. A component calls a React Query hook, for example `useCreateSession` in `apps/web/src/services/pairs/query-hooks.ts`.
2. The hook calls the domain service (`apps/web/src/services/pairs/service.ts`), which calls `apiClient` (`apps/web/src/libs/axios.ts`). The interceptor adds the Bearer token and `X-Accept-Language` from cookies.
3. In the API (`apps/api/src/main.ts`): CORS, then the guard on the controller (`AuthGuard()` → `JwtStrategy` loads the user), then the global `ValidationPipe` on the DTO.
4. The controller (`*.controller.ts`) passes the user and DTO to the service (`*.service.ts`). The service applies the business rules and calls the repository (`*.repository.ts`), which runs Drizzle queries on the `DATABASE_CONNECTION` instance.
5. The controller returns `buildResponse({ data, ... })`. Two global interceptors process the result: `ResponseInterceptor` wraps a bare value in the same envelope, and `TransformInterceptor` (`apps/api/src/transform.interceptor.ts`) runs `classToPlain`. Exceptions go through `ResponseExceptionFilter`. See [api-contract.md](api-contract.md#conventions).
6. The service in the web app returns `response.data.data`; the hook invalidates the query keys that the change affects.

## How a socket event travels

1. A REST call reaches `PairsService` (`apps/api/src/pairs/pairs.service.ts`), which writes to the database.
2. The service calls a `notify*` method of `PairsGateway` (`apps/api/src/pairs/pairs.gateway.ts`), injected in its constructor.
3. The gateway emits the event to a room: `user:<id>` or `pair:<pairId>`.
4. In each tab, `PairsWebSocketService` (`apps/web/src/services/websocket.ts`) receives it, removes the `{ type, data, timestamp }` envelope and calls the handlers registered with `on*`.
5. Hooks (`apps/web/src/hooks/usePairEvents.ts`, `usePairRequests.ts`, `usePresence.ts`) and `GlobalNotificationListener` update local state, show toasts or invalidate queries.

## API module map

`AppModule` (`apps/api/src/app.module.ts`) loads the config, i18n, the scheduler and these modules:

| Module | Folder | Controllers (routes) | Owns |
| --- | --- | --- | --- |
| `AuthModule` | `apps/api/src/auth/` | `/auth/*` | users and tokens, JWT strategy, `JwtModule`, Passport; exported to the other modules |
| `ProfileModule` | `apps/api/src/profile/` | `/profile`, `/users/search` | profile read, update, delete; user search |
| `MoviesModule` | `apps/api/src/movies/` | `/movies` | the user's library (`favorites`, `watched`) |
| `ReviewsModule` | `apps/api/src/reviews/` | `/reviews` | app reviews, one per user |
| `PairsModule` | `apps/api/src/pairs/` | `/pairs/*` and the `/pairs` socket namespace | pair requests, pairs, sessions, filters, swipes, matches; daily swipe and deck cleanup |
| `DatabaseModule` | `apps/api/src/database/` | — | the Drizzle instance (`DATABASE_CONNECTION`), SSL options (`ssl.ts`) |
| `CommonModule` | `apps/api/src/common/` | — | `EmailService` (Resend), `TMDBService`, `TokenService`, `FormatDataService`, e-mail templates |
| `AppController` | `apps/api/src/app.controller.ts` | `GET /` | health check |

Inside a feature module the files follow one pattern: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `schema.ts` (Drizzle tables), `dto/` and `*.docs.ts` (Swagger decorator options). No test file lives in `src/`: unit tests are in `apps/api/test/unit/`, in folders that mirror `src/`, and integration tests are in `apps/api/test/integration/`.

**Config.** `ConfigModule` loads `.env.stage.${STAGE}` (default `local`) and validates it with the zod schema in `apps/api/src/config.schema.ts`. See [local-dev.md](local-dev.md).

**i18n.** Translated API messages are in `apps/api/src/i18n/en/` and `apps/api/src/i18n/ua/` (`auth.json`, `content.json`). The `X-Accept-Language` header selects the language.

## Web app layers

| Layer | Where | Role |
| --- | --- | --- |
| Routes | `apps/web/src/app/` | App router pages and layouts: `(landing)`, `(auth)`, `app/` |
| Components | `apps/web/src/components/` | `app/` (signed-in area, `pairs/`), `common/` (UI kit on MUI), `landing/`, `icons/` |
| Hooks and stores | `apps/web/src/hooks/` | Zustand stores (`stores.ts`), socket hooks, UI hooks |
| Services | `apps/web/src/services/<domain>/` | `service.ts` (HTTP calls) and `query-hooks.ts` (React Query); `websocket.ts` (socket) |
| Libraries | `apps/web/src/libs/` | axios clients, next-auth options, React Query provider, socket config |
| Providers | `apps/web/src/providers/` | auth, Emotion cache, theme and toasts |
| Types | `apps/web/src/types/` | domain and payload types |

Details in [web-structure.md](web-structure.md).
