# Glossary

Terms used in the code and in these docs. Code names are in backticks.

| Term | Meaning |
| --- | --- |
| Pair | Two users linked for the pair mode. Table `pairs`; `user1_id` and `user2_id` are the two members, stored in user id order (smaller first) |
| Pair request | An invitation to pair. Table `pair_requests`; `requester_id` sends, `requested_id` responds; `status` `pending`, `accepted` or `rejected`; expires after 7 days |
| Session | One round of choosing something to watch, for one pair and one media type. Table `pair_sessions`; at most one session per pair is `filter_pending` or `active` |
| Session status | `filter_pending` (created, waiting for filters to be proposed and accepted), `active` (swiping), `completed` (ended) |
| Filters | The year range and genre ids of a session. Table `session_filters`, one row per session. One member proposes, the member who did not create the session accepts |
| Swipe | One member's verdict on one title in a session: `direction` `left` (no) or `right` (yes). Table `swipes`; deleted after 30 days when its session is completed |
| Match | A title that both members swiped right in the same session. Table `pair_matches` |
| Deck | The stored title sequence of one session. Both members read it, each from their own position. Table `session_deck`; deleted when the session ends |
| Watched (match) | `pair_matches.marked_watched`, set by either member |
| Media type | `movie` or `tv` (`MediaType` enum on both sides). A session has one |
| Content | Web term for a movie or TV show card, for example the `Content` type returned by `GET /pairs/sessions/:sessionId/next` |
| Library | The user's saved titles: table `movies`, `category` `favorites` or `watched`. Shown on `/app/favorites` and `/app/watched` |
| Review | A user's review of the app itself (text and rating), one per user. Table `reviews`; shown on `/reviews` |
| TMDB | The Movie Database, the source of all movie, TV and actor data |
| IMDB (in code) | Old naming for TMDB: `imdbApiClient`, `IMDB_BASE_URL`, `NEXT_PUBLIC_IMDB_API_KEY` and the column `movies.idb_id` all refer to TMDB |
| Tokens | The API's JWTs: access token (60 min) and refresh token (7 days). Cookies `accessToken` and `refreshToken` in the web app |
| Social login | Google sign-in: the web app sends the authorization code of the Google sign-in popup to `POST /auth/social`; the API exchanges it with Google, verifies the ID token of the exchange and returns its own tokens |
| User room | socket.io room `user:<userId>`; every socket of the user joins it at connect |
| Pair room | socket.io room `pair:<pairId>`; a socket joins it with `join-pair` while the pair is open (`SessionView`) |
| Presence | Who is connected: `online-users`, `user-online`, `user-offline` (pair partners) and `pair-user-online`, `pair-user-offline` (inside a pair room) |
| Envelope | `{ type, data, timestamp }`, the wrapper of socket events sent after a REST call. For REST, the response wrapper `{ data, code, message, status, meta? }` |
| Stage | The `STAGE` variable that selects the API env file. Local work uses `local` and `test` only |
| Guard | 1) A Nest guard such as `AuthGuard()`. 2) `scripts/assert-local-db.sh`, which stops `make` targets when `DB_HOST` is not local |
| Seeded users | Alice and Bob, created in the local database by `make db-seed` |
