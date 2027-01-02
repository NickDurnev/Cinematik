---
paths:
  - "e2e/**"
---

# Browser suite (`e2e/`)

Applies to `e2e/`. How to run it and what it uses: [docs/local-dev.md › Browser suite](../../docs/local-dev.md#browser-suite).

## When a change needs a browser test

- Any change to the pair flow between two users needs a scenario or a change in an existing one. This includes the pair request, the session, the filters, the swipes, the match, presence and the socket events of the `/pairs` namespace, on the API or the web side. The socket close when the session ends (the sign-out, a refused refresh) is covered by the sign-out and refused-refresh scenarios in `e2e/pairs-presence.spec.ts`; a change to it needs a step there.
- Any change to the library (add, change of category, removal, the library state of a title page, the gallery), on the API or the web side, needs a step in `e2e/library.spec.ts` or a change in one.
- Any change to the reviews page (create, edit, delete of a review, the one-review rule), on the API or the web side, needs a step in `e2e/reviews.spec.ts` or a change in one.
- Any change to the profile form (the password or e-mail change, the current password rule), on the API or the web side, needs a step in `e2e/profile.spec.ts` or a change in one.
- Any change to the session handling of the web API client (the 401 refresh and retry in `apps/web/src/libs/axios.ts`, the sign-in redirect of `AuthProvider`) needs a step in `e2e/session.spec.ts` or a change in one.
- Run `make e2e` for such a change before the PR, after `make ci`. CI runs the suite in the `e2e` job, which `checks` requires. A change that touches none of the pair flow, the library, the reviews, the profile form and the session handling does not need it.
- A fix for a fault in the pair flow, the library, the reviews, the profile form or the session handling gets a test step that fails without the fix.

## Rules

- **One user, one context.** Each user gets a context from `newUserContext` (`e2e/helpers/fixtures.ts`); a pair scenario has one per user: Alice and Bob, and Carol as a third user in one presence scenario. Never sign two users in one context.
- **Never wait for a fixed time.** No `waitForTimeout`, no sleep. Wait on visible state (`expect(...).toBeVisible()`) or on a network response.
- **Selectors by role and accessible name.** Use `getByRole`, `getByLabel`, `getByText`. Use `data-testid` only where nothing else identifies the element.
- **Nothing leaves the machine.** The fixtures block the TMDB hosts, and a test fails on a request to any other host that is not local. TMDB data for the API comes from `e2e/tmdb-stub.mjs`. TMDB data for the browser (the title pages) comes from `serveTitlePages` (`e2e/helpers/tmdb-pages.ts`): call it on the guarded context, after `newUserContext`, so that its route runs before the guard. It fulfils only `api.themoviedb.org/3`. Do not add a route that lets a request through.
- **One database, one worker, serial.** Every test starts with `resetDb()` (`beforeEach`); `e2e/pairs-presence.spec.ts` uses `resetDb({ withCarol: true })`, which also creates Carol. Do not enable parallel workers. Never run `make e2e` at the same time as `make test-integration` or `make ci`.
- **Ports.** API 8090, web 3100, TMDB stub 8091. Never 8080 or 3000.
- **Chromium only.** Do not add other browsers.
- **Assertions come from what the user sees**, and from the REST API where a step checks stored state. The suite never reads the database directly.

## Add a scenario

1. Create `e2e/<name>.spec.ts`. Import `test` and `expect` from `./helpers/fixtures`, never from `@playwright/test`.
2. Add `test.beforeEach(() => resetDb())`. For a pair scenario, create one context per user (Alice and Bob; add Carol only with `resetDb({ withCarol: true })`), sign each in (`signIn`), and open the pair page (`openPairsPage`). For a one-user scenario (the library, the reviews, the profile, the session), create one context and sign in Alice. Two tabs of one user are two pages of that context (`context.newPage()`).
3. Build the steps from the helpers in `e2e/helpers/pairs.ts` (`reachSwipeScreen`, `swipe`, `toastWithTitle`, …). Add a helper there when two specs need the same steps.
4. Name each `test.step` with a number and what the users see.
5. Run the suite with `make e2e` and check that the new scenario passes several times in a row.
