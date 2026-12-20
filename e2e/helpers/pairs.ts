import {
  expect,
  type Page,
  type WebSocket,
  type WebSocketRoute,
} from "@playwright/test";

/** One signed-in user of a pair scenario: the page and the user's display name. */
export interface PairUser {
  page: Page;
  name: string;
}

/** The TMDB stub names every title "Stub Movie NN" or "Stub Show NN" (e2e/tmdb-stub.mjs). */
const STUB_TITLE = /^Stub (Movie|Show) \d{2}$/;

// The latest socket.io connection of each page; a full load opens a new one.
const pairSockets = new WeakMap<Page, WebSocket>();

function trackPairSocket(page: Page): void {
  if (pairSockets.has(page)) {
    return;
  }
  page.on("websocket", ws => {
    if (new URL(ws.url()).pathname.startsWith("/socket.io")) {
      pairSockets.set(page, ws);
    }
  });
}

/**
 * Resolves when the server tells this page that the partner joined the pair
 * room (`pair-user-online` frame). Call it before the partner's action. It
 * proves that the partner's socket is in `pair:<pairId>`: room events that the
 * partner triggers next reach this page, and events of this page reach the partner.
 */
export function partnerJoinsRoom(page: Page): Promise<unknown> {
  return nextPairEvent(page, "pair-user-online");
}

/**
 * Resolves when the page's current socket gets the next frame of a server
 * event (`user-offline`, `match-found`, ...). Call it before the action that
 * sends the event.
 */
export function nextPairEvent(page: Page, event: string): Promise<unknown> {
  const ws = pairSockets.get(page);
  if (!ws) {
    throw new Error(
      "The page has no tracked socket: open it with openPairsPage",
    );
  }
  return ws.waitForEvent("framereceived", {
    predicate: frame => String(frame.payload).includes(`"${event}"`),
    timeout: 10_000,
  });
}

/**
 * Resolves when a new socket.io connection of the page gets `online-users`,
 * which the server sends to a socket after its handshake, when the socket is in
 * its `user:<id>` room. Register it before the navigation that opens the socket.
 */
export function nextSocketReady(page: Page): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      page.off("websocket", onSocket);
      reject(new Error("The page socket got no online-users frame in 10 s"));
    }, 10_000);
    function onSocket(ws: WebSocket) {
      if (!new URL(ws.url()).pathname.startsWith("/socket.io")) {
        return;
      }
      // The page that was open before the load can still open a socket, and
      // the load closes it: watch every new socket until one is ready.
      ws.on("framereceived", frame => {
        if (String(frame.payload).includes('"online-users"')) {
          clearTimeout(timer);
          page.off("websocket", onSocket);
          resolve();
        }
      });
    }
    page.on("websocket", onSocket);
  });
}

/**
 * Counts the socket.io connections that the page opens. Call it before the
 * navigation; the returned function gives the count so far.
 */
export function countPairSockets(page: Page): () => number {
  let count = 0;
  page.on("websocket", ws => {
    if (new URL(ws.url()).pathname.startsWith("/socket.io")) {
      count += 1;
    }
  });
  return () => count;
}

/**
 * Opens the pairs page with a full load and waits until the page's new socket
 * is connected and in its user room, so that user events (`pair-request`,
 * `pair-request-response`, `session-created`) reach the page.
 */
export async function openPairsPage(page: Page): Promise<void> {
  trackPairSocket(page);
  const socketReady = nextSocketReady(page);
  await page.goto("/app/pairs");
  await socketReady;
  await expect(
    page.getByRole("heading", { name: "Pairs", exact: true }),
  ).toBeVisible();
}

/**
 * Holds the page's next socket.io connections until the returned function is
 * called: the page sees a socket that is still connecting, as on a slow network.
 * The connections stay on localhost (the API).
 */
export async function holdPairSocket(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const released = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.routeWebSocket(
    /^ws:\/\/localhost:8090\/socket\.io\//,
    async ws => {
      await released;
      ws.connectToServer();
    },
  );
  return release;
}

/** Cuts and restores the socket.io connections of one page. */
export interface PairSocketControl {
  /** Closes the open connections on both sides; new ones wait until `restore`. */
  drop: () => void;
  /**
   * Closes the open connections on both sides; each new one fails at once (the
   * page gets a frame that it cannot read), until `restore`.
   */
  refuse: () => void;
  /**
   * Resolves when the page has closed `count` failed connections since the
   * last `refuse`. The page closes a failed connection after it handled the
   * failure.
   */
  refused: (count: number) => Promise<void>;
  /** Lets the waiting and the next connections reach the server. */
  restore: () => void;
}

/**
 * Routes the page's socket.io connections so that the test can take them down,
 * as a lost network does. Call it before the page opens its first socket: a
 * connection that opened before the route cannot be closed.
 */
export async function controlPairSocket(
  page: Page,
): Promise<PairSocketControl> {
  const open: { page: WebSocketRoute; server: WebSocketRoute }[] = [];
  let gate: Promise<void> = Promise.resolve();
  let openGate: () => void = () => undefined;
  let refusing = false;
  let refusedCount = 0;
  let refusedWaiters: { count: number; resolve: () => void }[] = [];
  await page.routeWebSocket(
    /^ws:\/\/localhost:8090\/socket\.io\//,
    async ws => {
      if (refusing) {
        ws.onClose(() => {
          refusedCount += 1;
          refusedWaiters = refusedWaiters.filter(waiter => {
            if (refusedCount < waiter.count) {
              return true;
            }
            waiter.resolve();
            return false;
          });
        });
        // Not an engine.io packet: the client reports an error and closes.
        ws.send("x");
        return;
      }
      await gate;
      open.push({ page: ws, server: ws.connectToServer() });
    },
  );
  const closeOpen = () => {
    for (const connection of open.splice(0)) {
      // An earlier socket of the page can be closed already.
      connection.page.close().catch(() => undefined);
      connection.server.close().catch(() => undefined);
    }
  };
  return {
    drop: () => {
      gate = new Promise<void>(resolve => {
        openGate = resolve;
      });
      closeOpen();
    },
    refuse: () => {
      refusing = true;
      refusedCount = 0;
      closeOpen();
    },
    refused: count =>
      new Promise<void>(resolve => {
        if (refusedCount >= count) {
          resolve();
          return;
        }
        refusedWaiters.push({ count, resolve });
      }),
    restore: () => {
      refusing = false;
      openGate();
    },
  };
}

/** Opens one pair with a full load of its link (`/app/pairs?pair=<id>`). */
export async function openPairByLink(
  page: Page,
  pairId: string,
): Promise<void> {
  trackPairSocket(page);
  await page.goto(`/app/pairs?pair=${pairId}`);
}

/**
 * `requester` finds `partner` by name and sends a pair request. The requester's
 * page must be on the pairs list (`openPairsPage`).
 */
export async function sendPairRequest(
  requester: PairUser,
  partner: PairUser,
): Promise<void> {
  const { page } = requester;
  await page
    .getByRole("textbox", { name: "Search by name..." })
    .fill(partner.name);
  await expect(page.getByText(partner.name, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add", exact: true }).click();
}

/**
 * `requester` finds `partner` by name and sends a pair request; `partner` accepts
 * it from the request toast. Both pages must be on the pairs list
 * (`openPairsPage`). Ends when both lists show the pair.
 */
export async function pairUp(
  requester: PairUser,
  partner: PairUser,
): Promise<void> {
  await sendPairRequest(requester, partner);

  const requestToast = partner.page
    .getByRole("alert")
    .filter({ hasText: `${requester.name} wants to pair!` });
  await expect(requestToast).toBeVisible();
  await requestToast
    .getByRole("button", { name: "Accept", exact: true })
    .click();

  for (const [user, other] of [
    [requester, partner],
    [partner, requester],
  ] as const) {
    await expect(
      user.page.getByRole("heading", { name: other.name, exact: true }),
    ).toBeVisible();
  }
}

/**
 * Opens the pair from the pairs list (the scenario has one pair) and returns
 * its id from the URL (`/app/pairs?pair=<id>`).
 */
export async function openPair(user: PairUser): Promise<string> {
  await user.page
    .getByRole("button", { name: "Start Session", exact: true })
    .click();
  await expect(user.page).toHaveURL(/\/app\/pairs\?pair=/);
  const pairId = new URL(user.page.url()).searchParams.get("pair");
  if (!pairId) {
    throw new Error("The pair page has no pair id in its URL");
  }
  return pairId;
}

/**
 * The creator, on the open pair, creates a session of the given media type
 * (movies by default) with the default year range; the web app proposes the
 * filters right after. Ends on the waiting view.
 */
export async function startSession(
  creator: PairUser,
  media: "movie" | "tv" = "movie",
): Promise<void> {
  const { page } = creator;
  await page
    .getByRole("button", {
      name: media === "tv" ? "TV Shows" : "Movies",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Start Swiping", exact: true })
    .click();
  await expect(
    page.getByText("Waiting for partner to accept filters..."),
  ).toBeVisible();
}

/** The accept-filters button of the waiting view. */
export function acceptFiltersButton(page: Page) {
  return page.getByRole("button", {
    name: "Accept Filters & Start",
    exact: true,
  });
}

/** The swipe button for a direction: "Liked" (right) or "Passed" (left). */
export function swipeButton(page: Page, direction: "right" | "left") {
  return page.getByRole("button", {
    name: direction === "right" ? "Liked" : "Passed",
    exact: true,
  });
}

/** The title on the current swipe card. */
export function titleOnCard(page: Page) {
  return page.getByText(STUB_TITLE);
}

/** Waits for the swipe screen and returns the title on its card. */
export async function currentTitle(page: Page): Promise<string> {
  const title = titleOnCard(page);
  await expect(title).toBeVisible();
  return (await title.textContent()) ?? "";
}

/**
 * Both users open the pair: `partner` first, then `creator`. Ends when the
 * partner's page knows that the creator is in the pair room. Returns the pair id.
 */
export async function openPairTogether(
  creator: PairUser,
  partner: PairUser,
): Promise<string> {
  await openPair(partner);
  await expect(
    partner.page.getByRole("button", { name: "Start Swiping", exact: true }),
  ).toBeVisible();
  const creatorJoined = partnerJoinsRoom(partner.page);
  const pairId = await openPair(creator);
  await creatorJoined;
  return pairId;
}

/**
 * Brings a pair from nothing to the swipe screen: `creator` sends the pair
 * request; both open the pair; `creator` creates the session and `partner`
 * accepts the filters that appear on the open pair. Both pages must be on the
 * pairs list (`openPairsPage`). Returns the pair id and the first title, which
 * both users see.
 */
export async function reachSwipeScreen(
  creator: PairUser,
  partner: PairUser,
  media: "movie" | "tv" = "movie",
): Promise<{ pairId: string; title: string }> {
  await pairUp(creator, partner);
  const pairId = await openPairTogether(creator, partner);
  await startSession(creator, media);
  await acceptFiltersButton(partner.page).click();
  const title = await currentTitle(creator.page);
  await expect(titleOnCard(partner.page)).toHaveText(title);
  return { pairId, title };
}

/** The answer of `POST /pairs/sessions/:sessionId/swipe` (inside `data`). */
export interface SwipeResult {
  matched: boolean;
  match?: { title: string };
}

/**
 * Swipes the current card, waits for the API to record the swipe and returns
 * the API's answer.
 */
export async function swipe(
  page: Page,
  direction: "right" | "left",
): Promise<SwipeResult> {
  const recorded = page.waitForResponse(
    response =>
      response.request().method() === "POST" &&
      /\/pairs\/sessions\/[^/]+\/swipe$/.test(new URL(response.url()).pathname),
  );
  await swipeButton(page, direction).click();
  const response = await recorded;
  expect(response.ok()).toBe(true);
  return (await response.json()).data as SwipeResult;
}

/** The toast that tells a user that the partner started a session. */
export function sessionStartedToast(page: Page) {
  return page
    .getByRole("alert")
    .filter({ hasText: "A swipe session was started!" });
}

/** A visible toast that names the title (the match toasts quote it). */
export function toastWithTitle(page: Page, title: string) {
  return page.getByRole("alert").filter({ hasText: title });
}

/**
 * The toast of a pair event whose title is exactly `title`. Exact, because a
 * REST toast can start with the same words ("Filters accepted! Starting...").
 */
export function eventToast(page: Page, title: string) {
  return page
    .getByRole("alert")
    .filter({ has: page.getByText(title, { exact: true }) });
}

// The react-toastify class of one toast. A toast gets its `alert` role only
// after it entered and loses it when it leaves, so the role cannot count them.
const TOAST_CLASS = "Toastify__toast";

/** The most toasts the app's `ToastContainer` shows; it queues the rest. */
const TOAST_LIMIT = 3;

/**
 * Keeps every toast that the page puts on screen, also after it closes, so
 * that a test can count the toasts that the user saw. Call it before the
 * page's first load; it applies to every later load of the page.
 */
export async function recordToasts(page: Page): Promise<void> {
  await page.addInitScript(toastClass => {
    const shown: Element[] = [];
    (window as unknown as { __shownToasts: Element[] }).__shownToasts = shown;
    new MutationObserver(() => {
      for (const toast of Array.from(
        document.getElementsByClassName(toastClass),
      )) {
        if (!shown.includes(toast)) {
          shown.push(toast);
        }
      }
    }).observe(document, { childList: true, subtree: true });
  }, TOAST_CLASS);
}

/**
 * In one page task: how many toasts are in the DOM now, and how many toasts
 * with the exact title the current page load showed so far.
 */
function readToasts(
  page: Page,
  title: string,
): Promise<{ live: number; shown: number }> {
  return page.evaluate(
    ([toastClass, text]) => ({
      live: document.getElementsByClassName(toastClass).length,
      shown: (
        window as unknown as { __shownToasts: Element[] }
      ).__shownToasts.filter(toast =>
        Array.from(toast.querySelectorAll("*")).some(
          element => element.textContent?.trim() === text,
        ),
      ).length,
    }),
    [TOAST_CLASS, title] as const,
  );
}

/**
 * Starts to count the toasts with the exact title that the page shows from now
 * on (the page must use `recordToasts`). Call the returned function after the
 * page got the socket event. It lets the page handle the event and render (two
 * animation frames), then polls until a read finds fewer than 3 toasts in the
 * DOM, and gives the count of that same read. The container queues a toast
 * only while it holds 3 (a leaving toast stays in the DOM until it is
 * removed), and it mounts the next queued toast in the same update that
 * removes one: a read with fewer than 3 toasts sees no queue. The DOM count and
 * the recorded count come from one page task, so no render falls between them.
 * Use it for the toasts that must show too (count 1): if the class changes,
 * those counts fail instead of every count reading 0.
 */
export async function countNewToasts(
  page: Page,
  title: string,
): Promise<() => Promise<number>> {
  const before = (await readToasts(page, title)).shown;
  return async () => {
    await page.evaluate(
      () =>
        new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    let shown = 0;
    await expect
      .poll(
        async () => {
          const read = await readToasts(page, title);
          shown = read.shown;
          return read.live;
        },
        { timeout: 15_000 },
      )
      .toBeLessThan(TOAST_LIMIT);
    return shown - before;
  };
}
