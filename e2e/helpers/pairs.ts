import { expect, type Page } from "@playwright/test";

/** One signed-in user of a pair scenario: the page and the user's display name. */
export interface PairUser {
  page: Page;
  name: string;
}

/** The TMDB stub names every title "Stub Movie NN" or "Stub Show NN" (e2e/tmdb-stub.mjs). */
const STUB_TITLE = /^Stub (Movie|Show) \d{2}$/;

/**
 * Opens the pairs page with a full load and waits until the tab's socket is
 * connected (the web service logs "WebSocket connected" on connect). Socket
 * events reach the page only after that, so call it before any step that needs
 * one. Later steps must stay on client-side navigation: a reload opens a new socket.
 */
export async function openPairsPage(page: Page): Promise<void> {
  const connected = page.waitForEvent("console", {
    predicate: message => message.text().startsWith("WebSocket connected"),
  });
  await page.goto("/app/pairs");
  await connected;
  await expect(
    page.getByRole("heading", { name: "Pairs", exact: true }),
  ).toBeVisible();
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
  const { page } = requester;
  await page
    .getByRole("textbox", { name: "Search by email..." })
    .fill(partner.name);
  await expect(page.getByText(partner.name, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add", exact: true }).click();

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
 * The creator, on the open pair, creates a movie session with the default year
 * range; the web app proposes the filters right after. Ends on the waiting view.
 */
export async function startSession(creator: PairUser): Promise<void> {
  const { page } = creator;
  await page.getByRole("button", { name: "Movies", exact: true }).click();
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
 * Brings a pair from nothing to the swipe screen: `creator` sends the pair
 * request, opens the pair and creates the session; `partner` opens the pair and
 * accepts the filters. Both pages must be on the pairs list (`openPairsPage`).
 * Returns the pair id and the first title, which both users see.
 */
export async function reachSwipeScreen(
  creator: PairUser,
  partner: PairUser,
): Promise<{ pairId: string; title: string }> {
  await pairUp(creator, partner);
  const pairId = await openPair(creator);
  await startSession(creator);
  await openPair(partner);
  await acceptFiltersButton(partner.page).click();
  const title = await currentTitle(creator.page);
  await expect(titleOnCard(partner.page)).toHaveText(title);
  return { pairId, title };
}

/** Swipes the current card and waits for the API to record the swipe. */
export async function swipe(
  page: Page,
  direction: "right" | "left",
): Promise<void> {
  const recorded = page.waitForResponse(
    response =>
      response.request().method() === "POST" &&
      /\/pairs\/sessions\/[^/]+\/swipe$/.test(new URL(response.url()).pathname),
  );
  await swipeButton(page, direction).click();
  expect((await recorded).ok()).toBe(true);
}

/** A visible toast that names the title (the match toasts quote it). */
export function toastWithTitle(page: Page, title: string) {
  return page.getByRole("alert").filter({ hasText: title });
}
