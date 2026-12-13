import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import {
  openPairsPage,
  type PairUser,
  reachSwipeScreen,
} from "./helpers/pairs";
import { signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

/** The partner status in the header of the swipe screen. */
function partnerStatus(user: PairUser, status: "Online" | "Offline") {
  return user.page.getByText(`Partner ${status}`, { exact: true });
}

// "Online" means that the partner is connected to the app, whichever page the
// partner has open.
test("both partners see each other online; a partner who leaves goes offline and comes back online", async ({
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

  await test.step("1. both reach the swipe screen: Bob opens the pair first, Alice second", async () => {
    await reachSwipeScreen(alice, bob);
  });

  await test.step("2. the user who arrived second and the user who arrived first both see the partner online", async () => {
    await expect(partnerStatus(alice, "Online")).toBeVisible();
    await expect(partnerStatus(bob, "Online")).toBeVisible();
  });

  await test.step("3. Bob closes the app; Alice sees him offline", async () => {
    await bobSession.context.close();
    await expect(partnerStatus(alice, "Offline")).toBeVisible();
  });

  await test.step("4. Bob signs in again; Alice sees him online", async () => {
    const bobAgain = await newUserContext();
    await signIn(bobAgain.page, USERS.bob);
    await expect(partnerStatus(alice, "Online")).toBeVisible();
  });
});
