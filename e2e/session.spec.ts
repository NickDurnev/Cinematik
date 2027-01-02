import type { Page } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { signIn } from "./helpers/sign-in";
import { LIBRARY_MOVIE, serveTitlePages } from "./helpers/tmdb-pages";
import { USERS } from "./helpers/users";

const API_PORT = "8090";
const MOVIE_PAGE = `/app/movies/${LIBRARY_MOVIE.id}`;
// Not a JWT: the route guard of the web app (`proxy.ts`) lets an opaque access
// token through, so the title page loads and the API refuses the token.
const UNUSABLE_ACCESS_TOKEN = "not-a-valid-token";
const LIBRARY_CONTROLS = [
  "Add to favorites",
  "Add to watched",
  "Remove from library",
];

/** Resolves with the next API response to `GET /movies/ids`. */
function libraryIds(page: Page) {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return (
      url.port === API_PORT &&
      response.request().method() === "GET" &&
      url.pathname === "/movies/ids"
    );
  });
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

  await test.step("2. Alice opens a title page: the app lands on the login page, no library control is enabled", async () => {
    const seen = await watchLibraryControls(page);
    const ids = libraryIds(page);
    await page.goto(MOVIE_PAGE);
    expect((await ids).status()).toBe(401);
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("button", { name: "Login", exact: true }),
    ).toBeVisible();
    expect(seen.enabled, "a library control was enabled").toBe(false);
  });

  await test.step("3. Alice signs in again from that page: the app opens the home page", async () => {
    await page.getByRole("textbox", { name: "Email" }).fill(USERS.alice.email);
    await page.getByLabel("Password").fill(USERS.alice.password);
    await page.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/home$/);
    await expect(
      page.getByRole("button", { name: "Account settings" }),
    ).toHaveText(USERS.alice.name[0]);
  });
});
