import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import {
  currentTitle,
  openPair,
  openPairsPage,
  type PairUser,
  reachSwipeScreen,
  swipe,
  titleOnCard,
  toastWithTitle,
} from "./helpers/pairs";
import { accessToken, signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

const API = "http://localhost:8090";

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

test("Alice likes and Bob passes the first title: no match, both go on to the same next title", async ({
  newUserContext,
  request,
}) => {
  test.setTimeout(60_000);

  const aliceSession = await newUserContext();
  const bobSession = await newUserContext();
  await signIn(aliceSession.page, USERS.alice);
  await signIn(bobSession.page, USERS.bob);
  await openPairsPage(aliceSession.page);
  await openPairsPage(bobSession.page);

  const alice: PairUser = { page: aliceSession.page, name: USERS.alice.name };
  const bob: PairUser = { page: bobSession.page, name: USERS.bob.name };

  let pairId = "";
  let firstTitle = "";

  await test.step("1. both reach the swipe screen on the same title", async () => {
    ({ pairId, title: firstTitle } = await reachSwipeScreen(alice, bob));
  });

  await test.step("2. Alice swipes right, Bob swipes left; neither sees a match toast", async () => {
    // swipe() waits for the API to answer the POST .../swipe of each user.
    expect((await swipe(alice.page, "right")).matched).toBe(false);
    expect((await swipe(bob.page, "left")).matched).toBe(false);
    for (const user of [alice, bob]) {
      await expect(toastWithTitle(user.page, firstTitle)).toHaveCount(0);
    }
  });

  await test.step("3. both show the same second title, still with no match toast", async () => {
    await expect(titleOnCard(alice.page)).not.toHaveText(firstTitle);
    const secondTitle = await currentTitle(alice.page);
    await expect(titleOnCard(bob.page)).toHaveText(secondTitle);
    for (const user of [alice, bob]) {
      await expect(toastWithTitle(user.page, firstTitle)).toHaveCount(0);
    }
  });

  await test.step("4. the API holds no match for the pair", async () => {
    const response = await request.get(`${API}/pairs/${pairId}/matches`, {
      headers: { Authorization: `Bearer ${await accessToken(alice.page)}` },
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).data).toEqual([]);
  });

  await test.step("5. Bob leaves the pair view; Alice ends the session; Bob opens the pair again and sees the form for a new session", async () => {
    // In-app navigation: the page keeps its query cache.
    await bob.page.getByRole("link", { name: "Pairs", exact: true }).click();
    await expect(
      bob.page.getByRole("heading", { name: "Your Pairs", exact: true }),
    ).toBeVisible();
    await alice.page
      .getByRole("button", { name: "End Session", exact: true })
      .click();
    await expect(
      alice.page.getByRole("heading", { name: "Your Pairs", exact: true }),
    ).toBeVisible();
    await openPair(bob);
    await expect(
      bob.page.getByRole("button", { name: "Start Swiping", exact: true }),
    ).toBeVisible();
    // Each year select is named by its label (and its value).
    await expect(
      bob.page.getByRole("combobox", { name: /^From Year/ }),
    ).toBeVisible();
    await expect(
      bob.page.getByRole("combobox", { name: /^To Year/ }),
    ).toBeVisible();
  });
});
