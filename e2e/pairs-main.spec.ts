import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import {
  acceptFiltersButton,
  currentTitle,
  openPair,
  openPairsPage,
  type PairUser,
  pairUp,
  startSession,
  swipe,
  swipeButton,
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

// The pair row stores the smaller user id as user1; the views must not depend on
// that order. The scenario runs with each user as the creator.
for (const [creatorKey, partnerKey] of [
  ["alice", "bob"],
  ["bob", "alice"],
] as const) {
  const creatorUser = USERS[creatorKey];
  const partnerUser = USERS[partnerKey];

  test(`${creatorUser.name} creates, ${partnerUser.name} accepts: a pair run from the request to a match`, async ({
    newUserContext,
    request,
  }) => {
    // Two browser contexts walk the whole flow in one test.
    test.setTimeout(60_000);

    const creatorSession = await newUserContext();
    const partnerSession = await newUserContext();
    await signIn(creatorSession.page, creatorUser);
    await signIn(partnerSession.page, partnerUser);
    await openPairsPage(creatorSession.page);
    await openPairsPage(partnerSession.page);

    const creator: PairUser = {
      page: creatorSession.page,
      name: creatorUser.name,
    };
    const partner: PairUser = {
      page: partnerSession.page,
      name: partnerUser.name,
    };
    const both = [creator, partner];

    let pairId = "";
    let title = "";

    await test.step("1. the creator sends a pair request, the partner accepts", async () => {
      await pairUp(creator, partner);
    });

    await test.step("2. the creator starts a session; only the partner can accept the filters", async () => {
      pairId = await openPair(creator);
      await startSession(creator);
      await openPair(partner);
      await expect(acceptFiltersButton(partner.page)).toBeVisible();
      await expect(acceptFiltersButton(creator.page)).toHaveCount(0);
    });

    await test.step("3. the partner accepts; both reach the swipe screen without a reload", async () => {
      await acceptFiltersButton(partner.page).click();
      title = await currentTitle(partner.page);
      await expect(titleOnCard(creator.page)).toHaveText(title);
    });

    await test.step("4. both swipe right on the title; both see the match toast", async () => {
      await swipe(creator.page, "right");
      await expect(titleOnCard(partner.page)).toHaveText(title);
      await swipe(partner.page, "right");
      for (const user of both) {
        await expect(toastWithTitle(user.page, title).first()).toBeVisible();
      }
    });

    await test.step("5. the partner ends the session; both leave the swipe screen without a reload", async () => {
      await partner.page
        .getByRole("button", { name: "End Session", exact: true })
        .click();
      for (const user of both) {
        await expect(swipeButton(user.page, "right")).toHaveCount(0);
        await expect(
          user.page.getByRole("button", { name: "End Session", exact: true }),
        ).toHaveCount(0);
      }
    });

    await test.step("6. the API holds one match with the title both saw", async () => {
      const alicePage = creatorKey === "alice" ? creator.page : partner.page;
      const response = await request.get(`${API}/pairs/${pairId}/matches`, {
        headers: { Authorization: `Bearer ${await accessToken(alicePage)}` },
      });
      expect(response.status()).toBe(200);
      const matches = (await response.json()).data;
      expect(matches).toHaveLength(1);
      expect(matches[0].title).toBe(title);
    });
  });
}
