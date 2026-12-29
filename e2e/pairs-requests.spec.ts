import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { openPairsPage, type PairUser, sendPairRequest } from "./helpers/pairs";
import { signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

// Every run starts from an empty database with Alice and Bob only.
test.beforeEach(() => {
  resetDb();
});

test("a new pair request appears in the open requests list and Bob accepts it from there", async ({
  newUserContext,
}) => {
  const aliceSession = await newUserContext();
  const bobSession = await newUserContext();
  await signIn(aliceSession.page, USERS.alice);
  await signIn(bobSession.page, USERS.bob);
  await openPairsPage(aliceSession.page);
  await openPairsPage(bobSession.page);

  const alice: PairUser = { page: aliceSession.page, name: USERS.alice.name };
  const bob: PairUser = { page: bobSession.page, name: USERS.bob.name };

  // The list of the page, not the toast: the toast names Alice too.
  const requestRow = bob.page
    .getByRole("region", { name: "Pending Requests" })
    .locator("div")
    .filter({ hasText: alice.name })
    .filter({
      has: bob.page.getByRole("button", { name: "Accept", exact: true }),
    })
    .last();

  await test.step("1. Alice sends a request; Bob sees a row with Alice in the open list, without a reload", async () => {
    await sendPairRequest(alice, bob);
    await expect(requestRow).toBeVisible();
  });

  await test.step("2. Bob accepts from the row; both see the pair", async () => {
    await requestRow
      .getByRole("button", { name: "Accept", exact: true })
      .click();
    for (const [user, other] of [
      [alice, bob],
      [bob, alice],
    ] as const) {
      await expect(
        user.page.getByRole("heading", { name: other.name, exact: true }),
      ).toBeVisible();
    }
  });
});
