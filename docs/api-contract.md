# API contract

The REST surface of the API, per module: method, path, auth and purpose. Request and response schemas are in Swagger, not here.

- **Swagger UI:** `http://localhost:8080/api` while the API runs (`make api`). The raw document is at `/api-json`.
- **OpenAPI file:** `docs/openapi.json`, tracked. Regenerate it with the API running: `make db`, `make api`, then `make openapi`. The target runs `apps/api/scripts/generate-openapi-schema.js` (it reads `/api-json`; `API_URL` overrides the default `http://localhost:8080`) and formats the file with Biome. If the API is down, it exits 1 and leaves the file unchanged. Regenerate after any change to a route, DTO or Swagger decorator.
- The real-time events are in [socket-contract.md](socket-contract.md).

## Conventions

- **Base URL:** the API root; there is no global prefix. Locally `http://localhost:8080`.
- **Auth column:** `JWT` = `AuthGuard()` (passport-jwt, `Authorization: Bearer <access token>`); `optional` = `OptionalAuthGuard` (`apps/api/src/auth/optional-auth-guard.ts`: the user is set when the token is valid, the request passes without it); `—` = no guard. See [auth.md](auth.md).
- **The guard decides auth.** The Auth column comes from the guards in the controllers (class-level or per route), not from the Swagger lock icon.
- **Validation:** a global `ValidationPipe` (`apps/api/src/main.ts`) checks DTOs with class-validator, with default options.
- **Language:** the `X-Accept-Language` header (`en` or `ua`) selects the language of translated messages (`nestjs-i18n`, `HeaderResolver` in `apps/api/src/app.module.ts`). Fallback `en`.
- **Response envelope:** every success response is `{ data, code, message, status: "success", meta? }`. Controllers build it with `buildResponse` (`apps/api/src/utils/response/response-wrapper.ts`); `ResponseInterceptor` wraps a bare return value the same way. `meta` (`{ total, page, limit, total_pages }`) is set on the paged lists.
- **Errors:** `ResponseExceptionFilter` (`apps/api/src/utils/response/response-exception.filter.ts`) returns `{ data: null, code, message, status: "error" }` with the HTTP status of the exception. When request validation fails, `message` holds every validation message joined with `; `. For an HTTP exception with status 400, 401, 403, 404, 409 or 500, `code` equals that status. Any other error has `code` 400: an HTTP exception with another status keeps its HTTP status, and an error that is not an HTTP exception answers with status 500. Read the HTTP status, not the `code` field, to tell errors apart.
- **CORS (HTTP):** the origins are configured in `apps/api/src/main.ts`; locally `http://localhost:3000` is allowed, and so is the `CLIENT_APP_BASE_URL` origin.

## Routes

### App (`apps/api/src/app.controller.ts`)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/` | — | Health check; returns `"OK"` |

### Auth (`apps/api/src/auth/auth.controller.ts`)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/signup` | — | Create an account from name, e-mail and password; send a confirmation e-mail; return tokens and user |
| POST | `/auth/signin` | — | E-mail and password sign-in; refuses an unconfirmed e-mail; returns tokens and user |
| POST | `/auth/social` | — | Google sign-in: exchange the authorization code of the Google sign-in popup in `{ code }` with Google, verify the ID token of the exchange against `GOOGLE_CLIENT_ID` (verified e-mail required), sign in to or create the account, return tokens and user; 400 without `code` or with one longer than 2048 characters, 401 when the exchange fails or its ID token does not verify, 409 when the account has a password (or was never confirmed) and Google does not manage the address, or the account waits for the confirmation of a new e-mail, 503 when `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is not set ([auth.md](auth.md#google-sign-in-and-existing-accounts)) |
| POST | `/auth/refresh` | — | Exchange `refresh_token` for a new access token |
| POST | `/auth/forgot-password` | — | Create a reset token and send the reset e-mail |
| POST | `/auth/reset-password` | — | Set a new password with a reset token |
| GET | `/auth/confirm-email` | — | Confirm the e-mail with `?token=` |

### Movies, the user's library (`apps/api/src/movies/movies.controller.ts`)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/movies` | JWT | The caller's library entries of one category: `?page=` and `?category=favorites\|watched`; 10 per page, with `meta` |
| POST | `/movies` | JWT | Add a title (TMDB id in `idb_id`, `media_type` `movie\|tv`, `movie` when absent, 400 when null, plus display fields; 400 when `title` or `tagline` is longer than 255 characters) to the caller's library; 409 when the caller already has the same `media_type` and `idb_id` |
| PATCH | `/movies/:id` | JWT | Update an entry in the caller's library |
| DELETE | `/movies/:id` | JWT | Delete an entry from the caller's library |
| GET | `/movies/ids` | JWT | `{ id, idb_id, category, media_type }` of every entry of the caller |

Every library entry in a response has `media_type` (`movie` or `tv`), and `vote_average` is a JSON number.

### Profile and users (`apps/api/src/profile/profile.controller.ts`, `apps/api/src/profile/users.controller.ts`)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/profile` | JWT | The caller's user data (`UserData` in `apps/api/src/types.ts`, with `is_left_review`) |
| PATCH | `/profile` | JWT | Update name, e-mail or password (`newPassword`). A new password or a new e-mail needs `currentPassword` (see [auth.md › Profile changes](auth.md#profile-changes)); an e-mail equal to the stored one, ignoring case and outer spaces, is not a change. A new e-mail resets `email_confirmed` and sends a confirmation e-mail |
| DELETE | `/profile` | JWT | Delete the caller's user row; the database deletes the rows that belong to the user with it (reviews, library, tokens, pair requests, swipes, pairs and their sessions with the filters, deck and matches of those sessions) |
| GET | `/users/search` | JWT | Users whose name contains `?query=` (case-insensitive) |

### Reviews, one per user (`apps/api/src/reviews/reviews.controller.ts`)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/reviews` | optional | Paged reviews with author name and picture, `?page=`, 10 per page; with a token, the caller's own review comes first on page 1 |
| POST | `/reviews` | JWT | Create the caller's review (`text` 5–200 chars, `rating`); 409 when the caller already has a review |
| PATCH | `/reviews` | JWT | Update the caller's review |
| DELETE | `/reviews` | JWT | Delete the caller's review |

### Pairs (`apps/api/src/pairs/pairs.controller.ts`)

Every pair route needs a JWT. The order of events and checks is in [pairs-flow.md](pairs-flow.md).

| Method | Path | Auth | Purpose | Socket event after |
| --- | --- | --- | --- | --- |
| POST | `/pairs/requests` | JWT | Send a pair request by `username` (exact `users.name`) or `email` | `pair-request` |
| GET | `/pairs/requests` | JWT | Pending requests sent to the caller, with `requester` | — |
| PATCH | `/pairs/requests/:id` | JWT | Accept or reject (`action: accept\|reject`); accept creates the pair | `pair-request-response` |
| GET | `/pairs` | JWT | The caller's pairs, each with `otherUser` | — |
| DELETE | `/pairs/:id` | JWT | Remove a pair (cascades to its sessions and matches) | — |
| POST | `/pairs/:pairId/sessions` | JWT | Create a session (`mediaType: movie\|tv`), status `filter_pending` | `session-created` |
| GET | `/pairs/:pairId/sessions/active` | JWT | The `filter_pending` or `active` session with `filters`, or `null` | — |
| PATCH | `/pairs/:pairId/sessions/:sessionId/filters` | JWT | Propose filters (`yearMin`, `yearMax`, `genreIds`) | `filters-proposed` |
| POST | `/pairs/:pairId/sessions/:sessionId/filters/accept` | JWT | The member who did not create the session accepts; status `active` | `filters-accepted` |
| POST | `/pairs/:pairId/sessions/:sessionId/end` | JWT | End the session; status `completed` | `session-ended` |
| GET | `/pairs/sessions/:sessionId/next` | JWT | Next title of the session deck that the caller has not swiped, or `null` | — |
| POST | `/pairs/sessions/:sessionId/swipe` | JWT | Record a swipe (`tmdbId`, `direction`); 400 when `tmdbId` is not in the session deck; a repeated swipe answers 200 with the stored result; returns `{ matched, match? }` | `partner-swiped`, then `match-found` on a match |
| GET | `/pairs/:pairId/matches` | JWT | Matches of the pair, `?mediaType=` and `?markedWatched=` optional | — |
| PATCH | `/pairs/:pairId/matches/:matchId/watched` | JWT | Set `marked_watched` from `{ watched }` | `match-watched-updated` |

## External API: TMDB

Movie, TV and actor data comes from TMDB (`https://api.themoviedb.org/3`):

- The web app calls TMDB directly with `imdbApiClient` (`apps/web/src/libs/axios.ts`) and `NEXT_PUBLIC_IMDB_API_KEY`, for browsing, search and detail pages (`apps/web/src/services/movies/`, `apps/web/src/services/tv-shows/`, `apps/web/src/services/actors/`).
- The API calls TMDB in `TMDBService` (`apps/api/src/common/services/tmdb.service.ts`) with `TMDB_API_KEY`, only for the pair mode. `TMDB_BASE_URL` (optional) replaces the base URL.
