# Pairs flow

The pair mode lets two users pick something to watch together: they pair up, open a session, agree on filters, swipe titles, and get a match when both swipe right on the same title. This doc follows one run end to end. At each step it names the REST route, what `PairsService` (`apps/api/src/pairs/pairs.service.ts`) checks and writes, and the socket event that follows. Payloads and rooms are in [socket-contract.md](socket-contract.md); tables in [data-model.md](data-model.md).

All routes are in `apps/api/src/pairs/pairs.controller.ts` and need a Bearer access token. The web calls them through `apps/web/src/services/pairs/service.ts` and the React Query hooks in `apps/web/src/services/pairs/query-hooks.ts`. The UI is the `/app/pairs` page (`apps/web/src/app/app/pairs/page.tsx`) and the components in `apps/web/src/components/app/pairs/`.

## Before the flow: sockets

Every page under `/app` mounts `GlobalNotificationListener` and `NotificationListener` (`apps/web/src/app/app/layout.tsx`). Both call `useWebSocket`, which connects the tab's socket with the access token. The socket joins `user:<id>` at connect. It joins `pair:<pairId>` while the pair is open: `SessionView` calls `usePairEvents(pairId)`, so the waiting view and the swipe screen both get the pair events. `PairsWebSocketService` keeps the pair ids it joined and emits `join-pair` for each of them on every `connect` (the first connect and each reconnect), so a pair opened before the socket connects, or a socket that reconnects, is in the room again; the server still checks membership. Events sent while the tab has no connection do not arrive later, so after each `connect` `usePairEvents` invalidates the active-session query of the open pair (`onConnect` of the service). The active-session query has `staleTime: 0`: each time a pair opens, the view reads the session again, because the partner can change it while the view is closed.

## 1. Pair request

| | |
| --- | --- |
| UI | `InviteUI` searches users with `GET /users/search?query=` (case-insensitive match on `users.name`) and sends the request with the chosen user's e-mail |
| REST | `POST /pairs/requests` with `{ username?, email? }` → `sendPairRequest` |
| Checks | one of `username` / `email` is given (400); the user exists (404; `username` is compared with `users.name`, `email` with `users.email`); not yourself (400); not already paired, in either order (400); no pending request that is not expired, in either direction (400) |
| Writes | a `pair_requests` row, `status: "pending"`, `expires_at` = now + 7 days. A request that is past its expiry is not listed |
| Socket | `pair-request` to `user:<requestedId>` |
| Web reaction | `NotificationListener` shows a toast with accept and reject buttons. `InviteUI` also lists incoming requests from `GET /pairs/requests` (pending requests where the caller is `requested_id`) |

## 2. Accept or reject

| | |
| --- | --- |
| REST | `PATCH /pairs/requests/:id` with `{ action: "accept" \| "reject" }` → `respondToPairRequest` |
| Checks | the request exists (404); the caller is `requested_id` (403); `status` is `pending` (400); `expires_at` is in the future (400) |
| Writes | `status` becomes `accepted` or `rejected`. On accept, a `pairs` row for the two users. `createPair` in `apps/api/src/pairs/pairs.repository.ts` stores the smaller user id (string order) as `user1_id` and the other as `user2_id`, so the columns do not say who sent the request |
| Socket | `pair-request-response` to `user:<requesterId>` only, with `accepted`. On accept, when both users are online, each gets `user-online` with the other's id (`notifyPairPresence`) |
| Web reaction | `usePairRequests` invalidates the `["pairs"]` queries; `GlobalNotificationListener` shows a toast when `accepted` is true. The pair list comes from `GET /pairs`, which adds `otherUser` to each pair |

## 3. Open the pair and create a session

The pair page keeps the selected pair in the URL (`/app/pairs?pair=<pairId>`) and renders `SessionView`. `SessionView` loads `GET /pairs/:pairId/sessions/active`: the session of the pair in `filter_pending` or `active` status with its `filters`, or `null`.

| | |
| --- | --- |
| REST | `POST /pairs/:pairId/sessions` with `{ mediaType: "movie" \| "tv" }` → `createSession` |
| Checks | the pair exists (404); the caller is a member (403); the pair has no session in `filter_pending` or `active` (400) |
| Writes | a `pair_sessions` row, `status: "filter_pending"`, `created_by_user_id` = caller |
| Socket | `session-created` to `pair:<pairId>` and to `user:<id>` of both members, in one broadcast |
| Web reaction | `GlobalNotificationListener` shows a toast with a link to `/app/pairs`. When the partner has the pair open, `usePairEvents` invalidates the active-session query. The gateway sends one broadcast to the three rooms, so a socket that is in the pair room and its user room gets the event once |

## 4. Propose filters

`SessionView` proposes filters right after it creates the session, with the year range picked on the form.

| | |
| --- | --- |
| REST | `PATCH /pairs/:pairId/sessions/:sessionId/filters` with `{ yearMin?, yearMax?, genreIds? }` → `proposeFilters` |
| Validation | years are integers 1900–2100; `genreIds` is a non-empty array of integers |
| Checks | the session and its pair exist (404); the caller is a member (403); `status` is `filter_pending` (400); `yearMin` ≤ `yearMax` (400) |
| Writes | inserts or updates the one `session_filters` row of the session; sets `filters_proposed_at` |
| Socket | `filters-proposed` to `pair:<pairId>` |
| Web reaction | when the partner has the pair open, `usePairEvents` invalidates the active-session query; the refetched session has `filters_proposed_at`, and `SessionView` shows the accept button to the partner who did not create the session |

The service loads the pair through `session.pair_id`.

## 5. Accept filters

| | |
| --- | --- |
| REST | `POST /pairs/:pairId/sessions/:sessionId/filters/accept` → `acceptFilters` |
| Checks | the caller is a member (403); the caller is not `created_by_user_id` (400); `status` is `filter_pending` and `filters_proposed_at` is set (400); a `session_filters` row exists (404) |
| Writes | `status: "active"`, `filters_accepted_at` |
| Socket | `filters-accepted` to `pair:<pairId>` |
| Web reaction | the accepting user's mutation invalidates the active-session query; on the creator's side `usePairEvents` invalidates it on `filters-accepted`. When `GET .../sessions/active` returns an `active` session, `SessionView` renders `SwipeScreen` |

The web handlers for `session-created`, `filters-proposed`, `filters-accepted` and `session-ended` show a toast, except in the tab that made the change: the mutation hook records the action (`services/pairs/own-actions.ts`, valid 15 s), and the handler skips the toast for the matching event. The refetch on the event still runs. The caller's mutation hooks invalidate the active-session query; on the partner's side `usePairEvents` invalidates it on `session-created`, `filters-proposed`, `filters-accepted` and `session-ended`.

## 6. Swipe

`SessionView` calls `usePairEvents(pairId)` when the pair opens, which emits `join-pair`. When the pair closes it emits `leave-pair`. `SwipeScreen` shows the partner as online while the partner is connected to the app, on any page: `usePresence` reads the connected users that the socket service keeps from `online-users`, `user-online` and `user-offline`. The server sends these events to pair partners only, so the set holds partners only. A pair accepted while both users are online shows each partner online at once. The partner goes offline when the partner's last socket closes. While the user's own tab has no connection, the service empties the set and the partner shows offline; the next connect sends `online-users` again.

Next title:

| | |
| --- | --- |
| REST | `GET /pairs/sessions/:sessionId/next` → `getNextContent` |
| Checks | member (403); `status` is `active` (400) |
| Reads | the session deck (`session_deck`): the row with the lowest `position` that the caller has not swiped |
| TMDB | only when the caller has no unswiped row. `TMDBService.discoverMoviesPage` or `discoverTVShowsPage` (`apps/api/src/common/services/tmdb.service.ts`) query one TMDB discover page with the year and genre filters. The first page of a session is random; the next pages follow in page order and wrap to page 1 after the last page (at most page 500). The service appends the titles that the deck does not hold yet, in page order, and reads at most 5 pages per request. One request makes at most 6 TMDB calls: one page-1 read to learn the page count of an empty deck, plus 5 pages |
| Returns | `{ id, title, posterPath, overview, voteAverage, releaseDate \| firstAirDate }` from the deck row, or `null` when the deck has wrapped through every page back to its first page, when the 5 pages gave the caller no new title, or when TMDB gives nothing (the web then shows "no more content") |

The deck is one stored title sequence for the session. Both members read it from their own position, so they get the same titles in the same order. A member who swipes ahead does not move the partner. Two requests that extend the deck at the same time append each page once.

Swipe:

| | |
| --- | --- |
| REST | `POST /pairs/sessions/:sessionId/swipe` with `{ tmdbId, direction: "left" \| "right" }` → `recordSwipe` |
| Checks | member (403); `status` is `active` (400); `tmdbId` is in the session deck (400) |
| Writes | a `swipes` row. A repeated swipe of the same title by the same member answers 200 with the stored result and writes nothing |
| Socket | `partner-swiped` to `pair:<pairId>`, except the swiper's own sockets |
| Response | `{ matched: false }`, or `{ matched: true, match }` (see step 7) |

## 7. Match

Inside the same `recordSwipe` call, when `direction` is `right`: the service looks for a swipe by the other member on the same `tmdbId` in this session. If that swipe is also `right`, it creates a `pair_matches` row (`tmdb_id`, `media_type`, and the title, poster and overview of the deck row) and emits `match-found` to `pair:<pairId>`. The swiper also gets the match in the REST response; `SwipeScreen` shows a toast, and `GlobalNotificationListener` shows the match toast for socket listeners.

## 8. End the session

| | |
| --- | --- |
| REST | `POST /pairs/:pairId/sessions/:sessionId/end` → `endSession` |
| Checks | member (403); `status` is not `completed` (400). A `filter_pending` session can also be ended |
| Writes | `status: "completed"`, `ended_at`; deletes the session deck |
| Socket | `session-ended` to `pair:<pairId>` |
| Web reaction | the user who ends it leaves the pair (`onExit`); on the partner's side `usePairEvents` invalidates the active-session query, which now returns `null`, so `SessionView` leaves the swipe screen |

`SwipeScreen` has the end button. After the end, the pair can create a new session.

## 9. Matches and watched

| | |
| --- | --- |
| REST | `GET /pairs/:pairId/matches?mediaType=&markedWatched=` → `getMatches` (member check, optional filters) |
| REST | `PATCH /pairs/:pairId/matches/:matchId/watched` with `{ watched: boolean }` → `markMatchAsWatched` (match exists, member) |
| Writes | `pair_matches.marked_watched` |
| Socket | `match-watched-updated` to `pair:<pairId>` |
| Web | the hooks `useMatches` and `useMarkMatchAsWatched` are in `apps/web/src/services/pairs/query-hooks.ts` |

## Other pair operations

- `DELETE /pairs/:id` removes a pair (member check). Foreign keys cascade to its sessions, filters, decks, swipes and matches. After the delete, each former member gets `user-offline` with the other's id, and every socket leaves the room `pair:<pairId>` (`notifyPairEnded`).
- `PairsService.cleanupOldSwipes` runs every day at 03:00 (`@Cron`) and deletes swipes older than 30 days that belong to a completed session. A session that is not completed (`filter_pending` or `active`) keeps all its swipes, so a partner never gets a title that was already swiped. The same job deletes the deck of a session whose last update is older than 30 days and that has no swipe in the last 30 days.
- `GET /pairs/requests` returns rows with `status` `pending` where the caller is `requested_id`.

## Session states

```
POST .../sessions          PATCH .../filters          POST .../filters/accept
──────────────────▶ filter_pending ──(filters_proposed_at set)──▶ active
                         │                                          │
                         └────────── POST .../end ──────────────────┴──▶ completed
```
