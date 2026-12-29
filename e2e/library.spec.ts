import type { Page, Response } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { signIn } from "./helpers/sign-in";
import {
  LIBRARY_MOVIE,
  LIBRARY_SHOW,
  serveTitlePages,
} from "./helpers/tmdb-pages";
import { USERS } from "./helpers/users";

const API_PORT = "8090";
const MOVIE_PAGE = `/app/movies/${LIBRARY_MOVIE.id}`;
const SHOW_PAGE = `/app/tv-shows/${LIBRARY_SHOW.id}`;

/** Resolves with the next API response to `method` on a path that matches `path`. */
function apiResponse(
  page: Page,
  method: string,
  path: RegExp,
): Promise<Response> {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return (
      url.port === API_PORT &&
      response.request().method() === method &&
      path.test(url.pathname)
    );
  });
}

/**
 * Opens a title page and waits until it shows the title. The library controls
 * stay disabled until the library state is loaded: the steps wait for an
 * enabled control before they read the state.
 */
async function openTitlePage(page: Page, path: string, title: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

/** Opens a library gallery and waits for its first page of entries. */
async function openGallery(page: Page, category: "favorites" | "watched") {
  const list = page.waitForResponse(response => {
    const url = new URL(response.url());
    return (
      url.port === API_PORT &&
      url.pathname === "/movies" &&
      url.searchParams.get("category") === category
    );
  });
  await page.goto(`/app/${category}`);
  expect((await list).status()).toBe(200);
}

/** Clicks a control and returns the API response of the request it sends. */
async function clickFor(
  page: Page,
  name: string,
  method: string,
  path: RegExp,
): Promise<Response> {
  const response = apiResponse(page, method, path);
  await page.getByRole("button", { name, exact: true }).click();
  return response;
}

const ENTRY = /^\/movies\/[0-9a-f-]{36}$/;

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

test("a title goes into the library, changes category and leaves it", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);

  const { context, page } = await newUserContext();
  // After the fixture guard, so these routes run first for TMDB API requests.
  await serveTitlePages(context);
  await signIn(page, USERS.alice);

  const addToFavorites = page.getByRole("button", {
    name: "Add to favorites",
    exact: true,
  });
  const addToWatched = page.getByRole("button", {
    name: "Add to watched",
    exact: true,
  });
  const remove = page.getByRole("button", {
    name: "Remove from library",
    exact: true,
  });
  const card = (title: string) =>
    page.getByRole("link", { name: new RegExp(title) });
  const navLink = (name: string) =>
    page.getByRole("navigation").getByRole("link", { name });

  await test.step("1. Alice adds the movie to her favourites", async () => {
    await openTitlePage(page, MOVIE_PAGE, LIBRARY_MOVIE.title);
    await expect(addToFavorites).toBeEnabled();
    const added = await clickFor(
      page,
      "Add to favorites",
      "POST",
      /^\/movies$/,
    );
    expect(added.status()).toBe(201);
    await expect(addToWatched).toBeEnabled();
    await expect(remove).toBeEnabled();
    await expect(addToFavorites).toHaveCount(0);
  });

  await test.step("2. After a reload the movie is still a favourite", async () => {
    await openTitlePage(page, MOVIE_PAGE, LIBRARY_MOVIE.title);
    await expect(addToWatched).toBeEnabled();
    await expect(remove).toBeVisible();
    await expect(addToFavorites).toHaveCount(0);
  });

  await test.step("3. Alice adds the TV show to her favourites", async () => {
    await openTitlePage(page, SHOW_PAGE, LIBRARY_SHOW.name);
    // The movie with the same TMDB id does not make the show an entry.
    await expect(addToFavorites).toBeEnabled();
    await expect(remove).toHaveCount(0);
    const added = await clickFor(
      page,
      "Add to favorites",
      "POST",
      /^\/movies$/,
    );
    expect(added.status()).toBe(201);
    await expect(addToWatched).toBeEnabled();
    await expect(remove).toBeEnabled();
  });

  await test.step("4. The favourites gallery shows the genres and opens each title page", async () => {
    await openGallery(page, "favorites");
    await expect(card(LIBRARY_SHOW.name)).toBeVisible();
    await expect(card(LIBRARY_MOVIE.title)).toBeVisible();
    // Each card shows the first genre of its stored entry.
    await expect(card(LIBRARY_SHOW.name)).toContainText(LIBRARY_SHOW.genre);
    await expect(card(LIBRARY_MOVIE.title)).toContainText(LIBRARY_MOVIE.genre);

    await card(LIBRARY_SHOW.name).click();
    await expect(page).toHaveURL(new RegExp(`${SHOW_PAGE}$`));
    await expect(
      page.getByRole("heading", { name: LIBRARY_SHOW.name }),
    ).toBeVisible();

    await page.goBack();
    await card(LIBRARY_MOVIE.title).click();
    await expect(page).toHaveURL(new RegExp(`${MOVIE_PAGE}$`));
    await expect(
      page.getByRole("heading", { name: LIBRARY_MOVIE.title }),
    ).toBeVisible();
  });

  await test.step("5. Alice moves the movie to watched and both galleries follow", async () => {
    // From here the step stays in the app: the favourites list stays in the
    // query cache, so only the refresh after the change can update it.
    await openGallery(page, "favorites");
    await expect(card(LIBRARY_MOVIE.title)).toBeVisible();
    await card(LIBRARY_MOVIE.title).click();
    await expect(page).toHaveURL(new RegExp(`${MOVIE_PAGE}$`));
    await expect(
      page.getByRole("heading", { name: LIBRARY_MOVIE.title }),
    ).toBeVisible();
    await expect(addToWatched).toBeEnabled();

    const changed = await clickFor(page, "Add to watched", "PATCH", ENTRY);
    expect(changed.status()).toBe(200);
    // The remove control is enabled only after the change settled; then a
    // watched title keeps the category control, disabled.
    await expect(remove).toBeEnabled();
    await expect(addToWatched).toBeDisabled();

    await navLink("Favorites").click();
    await expect(page).toHaveURL(/\/app\/favorites$/);
    await expect(card(LIBRARY_SHOW.name)).toBeVisible();
    await expect(card(LIBRARY_MOVIE.title)).toHaveCount(0);

    await navLink("Watched").click();
    await expect(page).toHaveURL(/\/app\/watched$/);
    await expect(card(LIBRARY_MOVIE.title)).toBeVisible();
  });

  await test.step("6. Alice removes both titles from the library", async () => {
    await openTitlePage(page, MOVIE_PAGE, LIBRARY_MOVIE.title);
    const movieRemoved = await clickFor(
      page,
      "Remove from library",
      "DELETE",
      ENTRY,
    );
    expect(movieRemoved.status()).toBe(200);
    await expect(addToFavorites).toBeEnabled();

    await openTitlePage(page, SHOW_PAGE, LIBRARY_SHOW.name);
    const showRemoved = await clickFor(
      page,
      "Remove from library",
      "DELETE",
      ENTRY,
    );
    expect(showRemoved.status()).toBe(200);
    await expect(addToFavorites).toBeEnabled();

    for (const category of ["favorites", "watched"] as const) {
      await openGallery(page, category);
      await expect(page.getByText("Nothing here yet")).toBeVisible();
      await expect(card("Library")).toHaveCount(0);
    }

    for (const [path, title] of [
      [MOVIE_PAGE, LIBRARY_MOVIE.title],
      [SHOW_PAGE, LIBRARY_SHOW.name],
    ] as const) {
      await openTitlePage(page, path, title);
      await expect(addToFavorites).toBeEnabled();
      await expect(remove).toHaveCount(0);
    }
  });
});

test("a tab with an old library state reads it again after a refused add", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);

  const { context, page: first } = await newUserContext();
  await serveTitlePages(context);
  await signIn(first, USERS.alice);
  // A second tab of the same user (same context, same cookies).
  const second = await context.newPage();

  const addToFavorites = (page: Page) =>
    page.getByRole("button", { name: "Add to favorites", exact: true });
  const remove = (page: Page) =>
    page.getByRole("button", { name: "Remove from library", exact: true });

  await test.step("1. Both tabs show the movie outside the library", async () => {
    for (const page of [first, second]) {
      await openTitlePage(page, MOVIE_PAGE, LIBRARY_MOVIE.title);
      await expect(addToFavorites(page)).toBeEnabled();
    }
  });

  await test.step("2. The second tab adds the movie", async () => {
    const added = await clickFor(
      second,
      "Add to favorites",
      "POST",
      /^\/movies$/,
    );
    expect(added.status()).toBe(201);
    await expect(remove(second)).toBeEnabled();
  });

  await test.step("3. The first tab is refused and shows the movie in the library", async () => {
    // The first tab still holds the state from before the add.
    await expect(addToFavorites(first)).toBeEnabled();
    const refused = await clickFor(
      first,
      "Add to favorites",
      "POST",
      /^\/movies$/,
    );
    expect(refused.status()).toBe(409);
    await expect(
      first
        .getByRole("alert")
        .filter({ hasText: "This title is already in your library." }),
    ).toBeVisible();
    await expect(remove(first)).toBeEnabled();
    await expect(addToFavorites(first)).toHaveCount(0);
  });
});
