# Socket contract

Every socket.io event between the web app and the API. All events live in one namespace, `/pairs`, and serve the pair mode ([pairs-flow.md](pairs-flow.md)). Change this file in the same change set as any event.

`scripts/check-socket-contract.sh` compares the event names in the two tables below with the code: `apps/api/src/pairs/pairs.gateway.ts` on the API side and `apps/web/src/services/websocket.ts` on the web side, in both directions. `make ci` runs it. It checks names only; keep the other columns correct by hand.

## Rule: REST changes state, the socket notifies

No socket event changes data. A user action is a REST call (`apps/api/src/pairs/pairs.controller.ts`). `PairsService` (`apps/api/src/pairs/pairs.service.ts`) writes to the database and then calls a `notify*` method of `PairsGateway`, which emits the event. The three client events only join or leave a room or relay a typing flag.

## Connection

| Item | API | Web |
| --- | --- | --- |
| Where | `PairsGateway` in `apps/api/src/pairs/pairs.gateway.ts`, `@WebSocketGateway({ namespace: "/pairs" })`, on the same HTTP server and port as the REST API | `PairsWebSocketService` in `apps/web/src/services/websocket.ts`, one instance per tab through `getWebSocketService()` |
| URL | — | `WEBSOCKET_CONFIG` in `apps/web/src/libs/websocket/config.ts`: `NEXT_PUBLIC_API_BASE_URL` (fallback `http://localhost:8080`) plus `/pairs` |
| CORS | `origin: CLIENT_APP_BASE_URL` (fallback `http://localhost:3000`), `credentials: true` | — |
| Options | — | `autoConnect: false`, reconnection with 1–5 s delay and 5 attempts, transports `websocket` then `polling` |
| Who connects | — | Each `useWebSocket` consumer (`apps/web/src/hooks/useWebSocket.ts`) reads the `accessToken` cookie and calls `connect(token)` when the tab has no connected socket. The service keeps one socket per tab: `connect` closes the previous socket before it opens a new one. A `connect` with the same token keeps a socket that is connecting or connected. After the last reconnect attempt fails, the tab has no socket; the next `useWebSocket` consumer that mounts connects again. Each path that clears the session cookies calls `disconnect()` (sign-out in `useLogout`, a refresh that the API refuses in `libs/axios.ts`, the e-mail change on the profile page): the socket closes and the service forgets its token and joined pair ids. A sign-in calls `disconnect()` too, before it stores the new tokens (`startSession` in `apps/web/src/services/user/query-hooks.ts`), so the consumers of the signed-in app mount and connect with the new token. |

### Authentication

1. The web app sends the access token in the handshake auth (`auth: { token }`); `handleConnection` reads it from `client.handshake.auth.token` only. A token in the query string is not read.
2. `validateToken` verifies the JWT with the `JwtService` of `AuthModule` (the same `JWT_SECRET` as REST), accepts it only as an access token (`typ` `"access"` or no `typ` claim, see [auth.md › Tokens](auth.md#tokens)), and requires the `id` claim. `handleConnection` then loads the user row of that id.
3. No token (or a `token` that is not a non-empty string), an invalid token, a refresh token or another `typ`, a missing `id` or no user row: the server logs a warning and calls `client.disconnect()`. The warning can hold the socket id, never a token value or a claim. When the user row or the user's partner ids cannot be read (a database error), the server logs an error that holds only the error name, and calls `client.disconnect()`.
4. On success the server reads the user's partner ids (the other member of each pair of the user, `getPartnerIds`), stores `client.data.userId`, adds the socket to its presence maps, joins the room `user:<id>`, sends `user-online` to the `user:<partnerId>` room of each partner and sends `online-users` to this socket. When the socket closed during the check, none of this happens.
5. The client may emit right after `connect` (the web app emits `join-pair` in its `connect` handler). The check is the first entry of the socket's event queue (`inOrder` in the gateway), so `join-pair`, `leave-pair` and `typing` that arrive during the check run after it, in the order they arrived. After a refused check they do nothing.

The server verifies the token in `handleConnection`. `connect(token)` puts the token into the socket options, so a reconnect sends the same token.

### Rooms

| Room | Joined by | Used for |
| --- | --- | --- |
| `user:<userId>` | every socket of the user, at connect | `pair-request`, `pair-request-response`, `session-created`, `user-online`, `user-offline`; the exclusion in `partner-swiped` |
| `pair:<pairId>` | `join-pair` (left with `leave-pair`; when the pair is deleted, every socket leaves it in `notifyPairEnded`) | all session, swipe and match events, pair presence, typing |

A user with two tabs has two sockets, both in `user:<userId>`. Presence state (`onlineUsers`, `socketToUser`) is in memory in the gateway instance. Presence goes to pair partners only: a user without a pair sends and gets no `user-online` or `user-offline`, and gets an empty `online-users` list. The gateway keeps no partner list; it reads the partner ids at connect and again when the user's last socket closes.

### Payload envelope

- Events sent by a `notify*` method (from a REST call) carry an envelope: `{ type: "<event name>", data, timestamp }`. The tables give the shape of `data`. The exceptions are `notifyPairPresence` and `notifyPairEnded`: they send `user-online` and `user-offline` with the bare `{ userId }` payload, as all presence events do.
- The presence and typing events (`online-users`, `user-online`, `user-offline`, `pair-user-online`, `pair-user-offline`, `partner-typing`) send the bare payload (no envelope).
- The web service registers one socket listener for each name in its `events` list. If the payload has both `type` and `data`, it passes `data` on; otherwise the whole payload. It then calls each handler with a new `{ type, data, timestamp }`, so every web handler reads `({ data })` (type `WebSocketEvent<T>` in `apps/web/src/types/websocket.ts`).
- Database rows go out as JSON: column names in snake_case, timestamps as ISO strings.

## Client → server events

<!-- client-events:begin -->
| event | payload | emitter (web) | handler (API) |
| --- | --- | --- | --- |
| `join-pair` | `pairId: string` | `joinPair()` in `apps/web/src/services/websocket.ts`; called by `usePairEvents` (`apps/web/src/hooks/usePairEvents.ts`) when `SessionView` mounts (the pair is open). The service keeps the joined pair ids and emits `join-pair` again for each on every `connect`, including reconnects | `handleJoinPair`: when the user of the socket is one of the two members of the pair, the socket joins `pair:<pairId>` and `pair-user-online` goes to the other sockets in the room; for any other user or pair id nothing happens |
| `leave-pair` | `pairId: string` | `leavePair()`; called by the cleanup of `usePairEvents` | `handleLeavePair`: leaves `pair:<pairId>`; when the socket was in that room, emits `pair-user-offline` to the room. A `pairId` that is not a string does nothing |
| `typing` | `{ pairId: string, isTyping: boolean }` | `sendTypingIndicator()` | `handleTyping`: when the socket is in `pair:<pairId>`, emits `partner-typing` to the other sockets in that room; otherwise (or for a `pairId` that is not a string) nothing happens |
<!-- client-events:end -->

## Server → client events

"Room" is the target. "Trigger" names the gateway method and, for REST-driven events, the service method and route. Web listener paths are under `apps/web/src/`.

<!-- server-events:begin -->
| event | payload (`data` for envelope events) | room | trigger (API) | web listeners |
| --- | --- | --- | --- | --- |
| `pair-request` | `pair_requests` row plus `requester: { id, name, email, picture }` | `user:<requestedId>` | `notifyPairRequest` ← `sendPairRequest`, `POST /pairs/requests` | `hooks/usePairRequests.ts` (stores it, invalidates a query); `components/app/pairs/NotificationListener.tsx` shows a toast with accept and reject buttons |
| `pair-request-response` | `{ request, pair?, accepted }`: the updated `pair_requests` row, the new `pairs` row when accepted | `user:<requesterId>` | `notifyPairRequestResponse` ← `respondToPairRequest`, `PATCH /pairs/requests/:id` | `hooks/usePairRequests.ts` (invalidates `["pairs"]`); `components/app/pairs/GlobalNotificationListener.tsx` (toast when accepted) |
| `session-created` | `pair_sessions` row plus `pairId` | `pair:<pairId>` and `user:<id>` of both members (one broadcast: each socket gets the event once) | `notifySessionCreated` ← `createSession`, `POST /pairs/:pairId/sessions` | `hooks/usePairEvents.ts` (invalidates the active-session query of the pair); `components/app/pairs/GlobalNotificationListener.tsx` (toast) |
| `filters-proposed` | `{ session }`: the `pair_sessions` row with `filters_proposed_at` set | `pair:<pairId>` | `notifyFiltersProposed` ← `proposeFilters`, `PATCH /pairs/:pairId/sessions/:sessionId/filters` | `hooks/usePairEvents.ts` (invalidates the active-session query of the pair); `components/app/pairs/GlobalNotificationListener.tsx` (toast) |
| `filters-accepted` | `{ session }`: the row with `status: "active"` | `pair:<pairId>` | `notifyFiltersAccepted` ← `acceptFilters`, `POST /pairs/:pairId/sessions/:sessionId/filters/accept` | `hooks/usePairEvents.ts` (invalidates the active-session query of the pair); `components/app/pairs/GlobalNotificationListener.tsx` (toast) |
| `session-ended` | `pair_sessions` row with `status: "completed"` | `pair:<pairId>` | `notifySessionEnded` ← `endSession`, `POST /pairs/:pairId/sessions/:sessionId/end` | `hooks/usePairEvents.ts` (invalidates the active-session query of the pair); `components/app/pairs/GlobalNotificationListener.tsx` (toast) |
| `partner-swiped` | `{ tmdbId, direction: "left" \| "right", userId }` | `pair:<pairId>` except every socket in `user:<swiperId>` | `notifyPartnerSwiped` ← `recordSwipe`, `POST /pairs/sessions/:sessionId/swipe` | `hooks/usePairEvents.ts` (in `SessionView`) → `components/app/pairs/SwipeScreen.tsx` shows it for 3 s |
| `match-found` | `pair_matches` row | `pair:<pairId>` | `notifyMatch` ← `recordSwipe`, when both members swiped right on the same `tmdbId` | `hooks/usePairEvents.ts`; `components/app/pairs/GlobalNotificationListener.tsx` (match toast) |
| `match-watched-updated` | `{ matchId, markedWatched }` | `pair:<pairId>` | `notifyMatchWatchedUpdate` ← `markMatchAsWatched`, `PATCH /pairs/:pairId/matches/:matchId/watched` | wrapper `onMatchWatchedUpdated` |
| `user-online` | `{ userId }` (no envelope) | `user:<partnerId>` of each partner of `userId` | `handleConnection`, on every new socket of `userId`; `notifyPairPresence` ← `respondToPairRequest`, `PATCH /pairs/requests/:id` on accept, when both members are online (each gets the other's id) | `services/websocket.ts` keeps the set of connected user ids for the tab → `hooks/usePresence.ts` (in `SessionView`) → partner status in `components/app/pairs/SwipeScreen.tsx` |
| `user-offline` | `{ userId }` (no envelope) | `user:<partnerId>` of each partner of `userId` | `handleDisconnect`, when the user's last socket closes (the partner ids are read again; nothing is sent when that read fails or the user connected again during it); `notifyPairEnded` ← `deletePair`, `DELETE /pairs/:id` (each member gets the other's id; then every socket leaves `pair:<pairId>`) | `services/websocket.ts` keeps the set of connected user ids for the tab → `hooks/usePresence.ts` (in `SessionView`) → partner status in `components/app/pairs/SwipeScreen.tsx` |
| `online-users` | `string[]`: the ids of the user's partners that are online (no envelope) | the connecting socket | `handleConnection` | `services/websocket.ts` keeps the set of connected user ids for the tab → `hooks/usePresence.ts` (in `SessionView`) → partner status in `components/app/pairs/SwipeScreen.tsx`; the set is replaced on each connect |
| `pair-user-online` | `{ userId, pairId }` (no envelope) | `pair:<pairId>` except the sender socket | `handleJoinPair` | wrapper `onPairUserOnline`; no hook uses it (the partner status comes from `user-online` / `user-offline`) |
| `pair-user-offline` | `{ userId, pairId }` (no envelope) | `pair:<pairId>` except the sender socket | emitted by `handleLeavePair` | wrapper `onPairUserOffline`; no hook uses it |
| `partner-typing` | `{ userId, isTyping }` (no envelope) | `pair:<pairId>` except the sender socket | `handleTyping` | `hooks/usePairEvents.ts` → `components/app/pairs/SwipeScreen.tsx` |
<!-- server-events:end -->

socket.io built-in events are not in the tables. The web service logs `connect`, `disconnect`, `connect_error` and `error`. The gateway uses the `handleConnection` and `handleDisconnect` lifecycle hooks.

## Changing the contract

1. Change the API first: the `notify*` method or `@SubscribeMessage` handler in `apps/api/src/pairs/pairs.gateway.ts`, and the service call that triggers it.
2. Change the web side in `apps/web/src/services/websocket.ts`: the `events` list, a typed `on*` wrapper (`this.on("…")`) or an emit method (`this.emit("…")`), and the payload type in `apps/web/src/types/websocket.ts`. The types are not shared between the apps.
3. Update the tables here, then run `scripts/check-socket-contract.sh`.
