import type { BrowserContext, Page } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { signIn } from "./helpers/sign-in";
import { LIBRARY_MOVIE, serveTitlePages } from "./helpers/tmdb-pages";
import { USERS } from "./helpers/users";

const API_PORT = "8090";
const MOVIE_PAGE = `/app/movies/${LIBRARY_MOVIE.id}`;
// A value the API refuses.
const UNUSABLE_ACCESS_TOKEN = "not-a-valid-token";
const LIBRARY_CONTROLS = [
  "Add to favorites",
  "Add to watched",
  "Remove from library",
];

/** Records the path of every GET request of the page to the API. */
function recordApiGets(page: Page): string[] {
  const paths: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.port === API_PORT && request.method() === "GET") {
      paths.push(url.pathname);
    }
  });
  return paths;
}

/**
 * Holds the answer to `GET /profile` until `release` is called. `AuthProvider`
 * sends this request at mount and redirects on its 401: while it is held, the
 * title page stays open, whichever request the page sends first.
 */
async function holdProfile(context: BrowserContext) {
  let release: () => void = () => undefined;
  const released = new Promise<void>(resolve => {
    release = resolve;
  });
  await context.route(
    url => url.port === API_PORT && url.pathname === "/profile",
    async route => {
      if (route.request().method() === "GET") {
        await released;
      }
      await route.fallback();
    },
  );
  return release;
}

/**
 * Records, for every document of the context, whether a library control was
 * rendered and whether one of them was ever enabled. A MutationObserver runs
 * from the start of each document and reports each change to the test, so the
 * record covers every render, not only the moments when the test looks.
 */
async function watchLibraryControls(page: Page) {
  const seen = { rendered: false, enabled: false };
  await page
    .context()
    .exposeFunction("reportLibraryControl", (state: { enabled: boolean }) => {
      seen.rendered = true;
      if (state.enabled) {
        seen.enabled = true;
      }
    });
  await page.context().addInitScript((names: string[]) => {
    const report = (
      window as unknown as {
        reportLibraryControl: (state: { enabled: boolean }) => void;
      }
    ).reportLibraryControl;
    const check = () => {
      document.querySelectorAll("button").forEach(button => {
        if (names.includes(button.textContent?.trim() ?? "")) {
          report({ enabled: !button.disabled });
        }
      });
    };
    new MutationObserver(check).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
  }, LIBRARY_CONTROLS);
  return seen;
}

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

test("a session that cannot be refreshed ends on the login page", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);
  const { context, page } = await newUserContext();
  await serveTitlePages(context);
  await signIn(page, USERS.alice);

  await test.step("1. the session ends: the access token is refused, no refresh token", async () => {
    await context.clearCookies({ name: "refreshToken" });
    // The same name, host and path `/` as the cookie of the app, so this value
    // replaces it (a cookie on another path would sit next to it).
    await context.addCookies([
      {
        name: "accessToken",
        value: UNUSABLE_ACCESS_TOKEN,
        url: new URL("/", page.url()).href,
        sameSite: "Strict",
      },
    ]);
    const names = (await context.cookies()).map(cookie => cookie.name);
    expect(names.filter(name => name === "accessToken")).toHaveLength(1);
    expect(names).not.toContain("refreshToken");
  });

  const seen = await watchLibraryControls(page);
  const apiGets = recordApiGets(page);
  const releaseProfile = await holdProfile(context);

  await test.step("2. Alice opens a title page: the library controls stay disabled, the library is not available", async () => {
    await page.goto(MOVIE_PAGE);
    await expect(
      page.getByRole("heading", { name: LIBRARY_MOVIE.title }),
    ).toBeVisible();
    // Long enough for the retries of a query that retries a 401 (1 s, 2 s, 4 s).
    await expect(
      page.getByText("Your library is not available right now."),
    ).toBeVisible({ timeout: 15_000 });
    // One request per query: a refused request is not sent again.
    expect(apiGets.filter(path => path === "/movies/ids")).toHaveLength(1);
    expect(new Set(apiGets).size).toBe(apiGets.length);
    expect(seen.rendered, "no library control was rendered").toBe(true);
    expect(seen.enabled, "a library control was enabled").toBe(false);
  });

  await test.step("3. the profile answer arrives: the app lands on the login page", async () => {
    releaseProfile();
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("button", { name: "Login", exact: true }),
    ).toBeVisible();
    expect(seen.enabled, "a library control was enabled").toBe(false);
  });

  await test.step("4. Alice signs in again from that page: the app opens the home page", async () => {
    await page.getByRole("textbox", { name: "Email" }).fill(USERS.alice.email);
    await page.getByLabel("Password").fill(USERS.alice.password);
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/home$/);
    await expect(
      page.getByRole("button", { name: "Account settings" }),
    ).toHaveText(USERS.alice.name[0]);
  });
});
