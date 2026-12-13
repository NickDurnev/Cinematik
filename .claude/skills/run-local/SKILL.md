---
name: run-local
description: Use to check a change in the running app with two signed-in users, Alice and Bob, in two Chrome windows ("run locally", "verify in the browser", "test the pair mode", "run-local"). Local stack only.
---

# Run locally with Alice and Bob

Run the app on the local stack and drive it as two users at once. `user1` is Alice, `user2` is Bob. Each user has a normal Chrome window with its own profile (`local/browser-profiles/user1`, `user2`), so each has its own cookies and session.

The MCP servers `user1` and `user2` (Chrome DevTools MCP, see `.mcp.json`) attach to the windows on debug ports 9225 and 9226. Their tools are `mcp__user1__*` and `mcp__user2__*` (`list_pages`, `select_page`, `navigate_page`, `take_snapshot`, `fill`, `click`, `wait_for`, `list_console_messages`, `list_network_requests`, `get_network_request`, `evaluate_script`).

## Exploratory, not repeatable

`run-local` is for looking at a change by hand. The repeatable check of the pair flow is the browser suite: `make e2e` (see [e2e rule](../../rules/e2e.md)). For a change to the pair flow, run `make e2e` as well; it does not replace looking at a new screen.

## Local only

This skill runs only against the local stack: web `http://localhost:3000`, API `http://localhost:8080`, Postgres in Docker on port 5433. Never use it against a deployed site or a stack with another `STAGE`. Navigate only to `http://localhost:3000`; never open any other site in these windows.

## Preconditions

1. `make setup` ran once on this machine. It migrates and seeds Alice and Bob. `make dev` does not migrate or seed. If the login fails with "user not found" or a database error, run `make db-migrate` and `make db-seed`.
2. The stack runs. Check that both servers answer (each command prints a status code, not `000`):
   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8080/api
   curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/login
   ```
   If either prints `000`, start the stack yourself with `make dev`, in the background (it does not exit), and repeat the check until both answer (the first web compile can take a minute).
3. The two windows run. Check: `curl -s http://127.0.0.1:9225/json/version` and `curl -s http://127.0.0.1:9226/json/version` both print JSON. If not, run `make browsers`.
4. Claude Code started from the repository root, so `.mcp.json` loads. The servers attach on the first tool call. If a `user1` or `user2` tool cannot connect, run `make browsers` and retry the call.

You may start the stack only with `make dev` and the windows only with `make browsers`. Never start the API, the web app, Postgres or Chrome in another way. If a precondition still fails, stop and report which one.

## Users

| Window | MCP server | Name | E-mail | Password |
| --- | --- | --- | --- | --- |
| `user1` | `mcp__user1__*` | Alice | `alice@example.com` | `Password123` |
| `user2` | `mcp__user2__*` | Bob | `bob@example.com` | `Password123` |

These credentials exist only in the local database.

## Step 1: Log in both users

Do these steps in `user1` as Alice, then in `user2` as Bob.

1. `list_pages`, then `select_page` on a page of the window (any tab).
2. `navigate_page` to `http://localhost:3000/login`.
3. If the page goes to `/app/...`, the profile already has a session. `navigate_page` to `http://localhost:3000/app/profile` and `take_snapshot`: the user's name is the heading next to the avatar. If it is the right user, go to step 6. If not, open the user menu (the avatar at the right of the app header), `click` "Logout", and go back to step 2.
4. `take_snapshot`. `fill` the "Email" field and the "Password" field. `click` the "Login" button.
5. `wait_for` the URL `/app/home` and the home page text "Upcoming movies" or "Top rated movies". An error toast instead means the login failed: record its text and the failed request (see Capture evidence) and stop.
6. Record: "user1 signed in as Alice" (or Bob for `user2`).

## Step 2: Drive the flow

Read [docs/pairs-flow.md](../../../docs/pairs-flow.md) for the flow under test. It names the REST route, the checks and the socket event at each step. The pair page is `http://localhost:3000/app/pairs`. Use `take_snapshot` before each `click` or `fill`, and use the element uids from the latest snapshot.

Pair mode, from zero to the swiping view:

1. **Pair request.** In both windows, `navigate_page` to `/app/pairs`. If "Your Pairs" already lists the other user in both windows, skip to step 3. In `user1`, type `Bob` into the "Find Friends" search field. The search matches the user name, starts after more than 2 characters, and waits 500 ms. `click` "Add" next to Bob. Expect the toast "Invitation sent!".
2. **Accept.** `user2` sees the request in two places: a toast "Alice wants to pair!" (it closes after 10 s), and a row with Alice under "Pending Requests" on `/app/pairs`. Each has an "Accept" button; `click` either one. Expected: a `PATCH /pairs/requests/<id>` request with status 200, and both windows list the pair under "Your Pairs".
3. **Session.** In `user1`, `click` "Start Session" on the pair with Bob. The URL becomes `/app/pairs?pair=<id>`. Pick "Movies", keep the default years (From Year 2000, To Year 2024), `click` "Start Swiping". Expect "Waiting for Partner". If the page shows an existing session instead, continue from the state it shows.
4. **Accept filters.** In `user2`, `click` "Start Session" on the pair with Alice. Expect "Waiting for Partner" with the button "Accept Filters & Start" (only the user who did not create the session sees it). `click` it.
5. **Swiping view.** Both windows show the swipe screen: the "End Session" button, the partner status "Partner Online" or "Partner Offline", and a title card with the "Liked" and "Passed" buttons. "No more content!" also counts as the swiping view; it means the API got no title from TMDB (see [docs/local-dev.md › Local limits](../../../docs/local-dev.md#local-limits)).
6. Optional, only when the change under test touches swiping or ending a session: swipe with "Liked" in both windows, end the session with "End Session".

At each step, record what you clicked and what each window showed.

**If a step's result differs from the expected result:** record the step, what you expected and what you saw, with console and network evidence (see Capture evidence). You may reload the page once and retry the step, or use the other way the step names, so the check can continue; record that you did. If it still differs, stop and report. Never change product code, call the API directly, or edit the database to get past a step.

## Capture evidence

After each step, and always when a step fails, in both windows:

- **Console:** `list_console_messages`. Record every error and warning, with its text.
- **Network:** `list_network_requests`. Record every request to `localhost:8080` with status 400 or higher, and any failed request. For each one, `get_network_request` and record the method, URL, status and the `message` of the response body.
- **Socket frames:** look for the request to `localhost:8080/socket.io/` with type websocket, and run `get_network_request` on it; record the event names in the frames when the tool shows them. The tool often lists no websocket request or no frames: then say so, and use the toasts and the view changes as the evidence that an event arrived.
- **A click that does nothing:** if `click` reports success but the page does not change in one window, take a new snapshot and click again once. If it still does nothing, record it as a tool problem (not a product fault), and ask for `make browsers-down` and `make browsers`. `make browsers` starts Chrome with flags that keep a window behind the other one live.
- **API log:** if you started `make dev`, read its output for errors in the same time window. If someone else started it, say that the API log was not read.

Never copy into the report, a file, an issue or a chat: tokens, cookies, `Authorization` headers, or env values. Write `<redacted>` in their place.

## Shut down

1. `make browsers-down`. It closes only the two windows. `make browsers-reset` also deletes both profiles.
2. If you started `make dev`, stop it (Ctrl-C, or stop the background task you started), then run `make db-down` (it stops Postgres and keeps the data). If someone else started it, leave it running and say so.
3. `git status --porcelain`. If `apps/api/generated/i18n.generated.ts` changed, run `git checkout apps/api/generated/i18n.generated.ts`. Nothing under `local/` may appear.

Close the windows after the session: while they are open, any local process can control them through the debug ports.

## Report

For each step: what you did as Alice and as Bob, what each window showed, and where the flow stopped. Then list console errors, failed requests (method, URL, status, message) and socket evidence.

Faults found: describe each with steps, expected, actual and evidence. If a fault is security-relevant (for example one user can read or change another user's data, or the API accepts a request it must refuse), mark it as such and report it only to the maintainer, privately. It never goes into a public issue, PR comment, doc or commit message: the repository is public.

## Done

- Both users signed in, each in their own window, with the right name.
- The flow reached its last step, or stopped at a named step with console, network and socket evidence.
- Windows closed, servers you started stopped, `git status --porcelain` clean apart from your own change.
