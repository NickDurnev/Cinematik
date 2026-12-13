import type { BrowserContext } from "@playwright/test";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
// The web app calls TMDB from the browser. The suite never reaches it.
const BLOCKED_HOSTS = new Set(["api.themoviedb.org", "image.tmdb.org"]);

/**
 * Keeps every request of the context on this machine. Requests to the TMDB hosts
 * are aborted. Any other request that leaves localhost is aborted and recorded:
 * the returned list must be empty at the end of the test.
 */
export async function blockOutside(context: BrowserContext): Promise<string[]> {
  const outside: string[] = [];
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (LOCAL_HOSTS.has(url.hostname)) {
      return route.continue();
    }
    if (!BLOCKED_HOSTS.has(url.hostname)) {
      outside.push(url.origin + url.pathname);
    }
    return route.abort("blockedbyclient");
  });
  return outside;
}
