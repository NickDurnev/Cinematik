import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import {
  openPairsPage,
  type PairUser,
  reachSwipeScreen,
  titleOnCard,
} from "./helpers/pairs";
import { signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

test("a TV session links the swipe card to the TV page", async ({
  newUserContext,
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

  await reachSwipeScreen(alice, bob, "tv");

  // The card has no link element: a tap on it opens the details page. The card
  // content ignores pointer events, so the click lands on the card behind it.
  // The test checks the route only, not the page content.
  await titleOnCard(alice.page).click({ force: true });
  await expect(alice.page).toHaveURL(/\/app\/tv-shows\/8\d{5}$/);
});
