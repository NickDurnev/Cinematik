import {
  type BrowserContext,
  test as base,
  expect,
  type Page,
} from "@playwright/test";

export { expect };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
// The web app calls TMDB from the browser. The suite never reaches it.
const TMDB_HOSTS = new Set(["api.themoviedb.org", "image.tmdb.org"]);

const isLocal = (url: URL) => LOCAL_HOSTS.has(url.hostname);

/**
 * Keeps every request of the context on this machine. HTTP requests to the TMDB
 * hosts are aborted. Any other HTTP request or WebSocket that leaves localhost is
 * aborted or closed and recorded in `outside`.
 */
async function guard(context: BrowserContext, outside: string[]) {
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (isLocal(url)) {
      return route.continue();
    }
    if (!TMDB_HOSTS.has(url.hostname)) {
      outside.push(url.origin + url.pathname);
    }
    return route.abort("blockedbyclient");
  });
  await context.routeWebSocket(
    () => true,
    ws => {
      const url = new URL(ws.url());
      if (isLocal(url)) {
        ws.connectToServer();
        return;
      }
      outside.push(url.origin + url.pathname);
      ws.close();
    },
  );
}

export interface UserSession {
  context: BrowserContext;
  page: Page;
}

interface Fixtures {
  /** Outside requests of every guarded context; must stay empty. */
  outsideRequests: string[];
  /** Opens a new guarded, signed-out browser context with one page. */
  newUserContext: () => Promise<UserSession>;
}

/**
 * The suite's `test`. The default `context` and every context from
 * `newUserContext` are guarded; the test fails at teardown when one of them made
 * a request outside localhost.
 */
export const test = base.extend<Fixtures>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the fixture dependencies from this pattern
  outsideRequests: async ({}, use) => {
    const outside: string[] = [];
    await use(outside);
    expect(outside, "requests that left localhost").toEqual([]);
  },
  context: async ({ context, outsideRequests }, use) => {
    await guard(context, outsideRequests);
    await use(context);
  },
  newUserContext: async ({ browser, outsideRequests }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext();
      contexts.push(context);
      await guard(context, outsideRequests);
      return { context, page: await context.newPage() };
    });
    for (const context of contexts) {
      await context.close();
    }
  },
});
