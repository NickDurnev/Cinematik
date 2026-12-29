import type { Page, Response } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

const API_PORT = "8090";
const REVIEWS_PAGE = "/reviews";
const REVIEW_TEXT = "A review sent from the first tab.";
const SECOND_TEXT = "A review sent from the second tab.";

/** Resolves with the next API response to a POST of a review. */
function reviewCreated(page: Page): Promise<Response> {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return (
      url.port === API_PORT &&
      response.request().method() === "POST" &&
      url.pathname === "/reviews"
    );
  });
}

/** Opens the reviews page and waits for the create form of a signed-in user. */
async function openReviewsPage(page: Page) {
  await page.goto(REVIEWS_PAGE);
  await expect(page.getByPlaceholder("Add a comment...")).toBeVisible();
}

/** The review of the list that shows `text`. */
function listedReview(page: Page, text: string) {
  return page.getByRole("listitem").filter({ hasText: text });
}

/** Fills the review form and sends it; returns the API response of the POST. */
async function sendReview(page: Page, text: string): Promise<Response> {
  const created = reviewCreated(page);
  await page.getByPlaceholder("Add a comment...").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  return created;
}

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

test("a second review from another tab turns the form into the stored review", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);

  const { context, page: first } = await newUserContext();
  await signIn(first, USERS.alice);
  // The same user in a second tab: the user store lives in sessionStorage, so
  // each tab has its own copy of `is_left_review`.
  const second = await context.newPage();

  await test.step("1. Alice opens the reviews page in two tabs and sees the form in both", async () => {
    await openReviewsPage(first);
    await openReviewsPage(second);
  });

  await test.step("2. The first tab sends a review and shows it", async () => {
    const created = await sendReview(first, REVIEW_TEXT);
    expect(created.status()).toBe(201);
    await expect(listedReview(first, REVIEW_TEXT)).toBeVisible();
    await expect(first.getByPlaceholder("Add a comment...")).toHaveCount(0);
  });

  await test.step("3. The second tab sends a review, gets an error toast and shows the stored review", async () => {
    const refused = await sendReview(second, SECOND_TEXT);
    expect(refused.status()).toBe(409);
    await expect(
      second
        .getByRole("alert")
        .filter({ hasText: "You have already left a review." }),
    ).toBeVisible();
    // No reload: the page takes the API's answer and shows the stored review.
    await expect(listedReview(second, REVIEW_TEXT)).toBeVisible();
    await expect(second.getByPlaceholder("Add a comment...")).toHaveCount(0);
  });

  await test.step("4. The second tab edits the stored review", async () => {
    await second.getByRole("button", { name: "update", exact: true }).click();
    await expect(second.getByPlaceholder("Add a comment...")).toHaveValue(
      REVIEW_TEXT,
    );
  });
});
