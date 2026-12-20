---
paths:
  - "e2e/**"
---

# Browser suite (`e2e/`)

Applies to `e2e/`. How to run it and what it uses: [docs/local-dev.md › Browser suite](../../docs/local-dev.md#browser-suite).

## When a change needs a browser test

- Any change to the pair flow between two users needs a scenario or a change in an existing one. This includes the pair request, the session, the filters, the swipes, the match, presence and the socket events of the `/pairs` namespace, on the API or the web side.
- Run `make e2e` for such a change before the PR, after `make ci`. CI runs the suite in the `e2e` job, which `checks` requires. A change that touches no pair flow does not need it.
- A fix for a fault in the pair flow gets a test step that fails without the fix.

## Rules

- **Two users, two contexts.** Alice and Bob each get a context from `newUserContext` (`e2e/helpers/fixtures.ts`). One context is one user: never sign two users in one context.
- **Never wait for a fixed time.** No `waitForTimeout`, no sleep. Wait on visible state (`expect(...).toBeVisible()`) or on a network response.
- **Selectors by role and accessible name.** Use `getByRole`, `getByLabel`, `getByText`. Use `data-testid` only where nothing else identifies the element.
- **Nothing leaves the machine.** The fixtures block the TMDB hosts, and a test fails on a request to any other host that is not local. TMDB data comes from `e2e/tmdb-stub.mjs`. Do not add a route that lets a request through.
- **One database, one worker, serial.** Every test starts with `resetDb()` (`beforeEach`). Do not enable parallel workers. Never run `make e2e` at the same time as `make test-integration` or `make ci`.
- **Ports.** API 8090, web 3100, TMDB stub 8091. Never 8080 or 3000.
- **Chromium only.** Do not add other browsers.
- **Assertions come from what the user sees**, and from the REST API where a step checks stored state. The suite never reads the database directly.

## Add a scenario

1. Create `e2e/<name>.spec.ts`. Import `test` and `expect` from `./helpers/fixtures`, never from `@playwright/test`.
2. Add `test.beforeEach(() => resetDb())`, create the two contexts, sign both in (`signIn`), and open the pair page (`openPairsPage`).
3. Build the steps from the helpers in `e2e/helpers/pairs.ts` (`reachSwipeScreen`, `swipe`, `toastWithTitle`, …). Add a helper there when two specs need the same steps.
4. Name each `test.step` with a number and what both users see.
5. Run the suite with `make e2e` and check that the new scenario passes several times in a row.
