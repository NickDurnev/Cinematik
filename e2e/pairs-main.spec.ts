import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import {
  acceptFiltersButton,
  countNewToasts,
  currentTitle,
  eventToast,
  holdPairSocket,
  nextPairEvent,
  openPair,
  openPairByLink,
  openPairsPage,
  openPairTogether,
  type PairUser,
  pairUp,
  partnerJoinsRoom,
  recordToasts,
  sessionStartedToast,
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

// The scenario runs with each user as the creator: either partner can create the
// session. (The user ids are new on each reset, so the user1/user2 order of the
// pair row is not fixed by this.)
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
    test.setTimeout(90_000);

    const creatorSession = await newUserContext();
    const partnerSession = await newUserContext();
    // Counts the toasts each user saw, also those that closed or waited in
    // the queue of the toast container.
    await recordToasts(creatorSession.page);
    await recordToasts(partnerSession.page);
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

    await test.step("2. both open the pair; the creator starts a session; only the partner can accept the filters and gets the event toasts, without a reload", async () => {
      pairId = await openPairTogether(creator, partner);
      const creatorGotCreated = nextPairEvent(creator.page, "session-created");
      const creatorGotProposed = nextPairEvent(
        creator.page,
        "filters-proposed",
      );
      // The recipient's counts prove that the recorder finds toasts at all.
      const partnerCreatedToasts = await countNewToasts(
        partner.page,
        "A swipe session was started!",
      );
      const partnerProposedToasts = await countNewToasts(
        partner.page,
        "Filters proposed",
      );
      const creatorCreatedToasts = await countNewToasts(
        creator.page,
        "A swipe session was started!",
      );
      const creatorProposedToasts = await countNewToasts(
        creator.page,
        "Filters proposed",
      );
      await startSession(creator);
      await expect(acceptFiltersButton(partner.page)).toBeVisible();
      await expect(acceptFiltersButton(creator.page)).toHaveCount(0);
      // The partner's socket is in the pair room and in the user room: it gets
      // session-created once. The filters-proposed event came after it.
      await expect(sessionStartedToast(partner.page)).toHaveCount(1);
      // A button inside a button is invalid HTML: the close control is a sibling.
      await expect(sessionStartedToast(partner.page)).toBeVisible();
      await expect(
        sessionStartedToast(partner.page).locator("button button"),
      ).toHaveCount(0);
      // The container shows at most 3 toasts and queues the rest: wait for a
      // queued toast to come on screen.
      await expect(eventToast(partner.page, "Filters proposed")).toHaveCount(
        1,
        { timeout: 15_000 },
      );
      // The creator's tab got both events, but shows no toast for its own action.
      await creatorGotCreated;
      await creatorGotProposed;
      expect(await creatorCreatedToasts()).toBe(0);
      expect(await creatorProposedToasts()).toBe(0);
      expect(await partnerCreatedToasts()).toBe(1);
      expect(await partnerProposedToasts()).toBe(1);
    });

    await test.step("3. the creator reloads the pair while waiting; the partner accepts; both reach the swipe screen", async () => {
      // The creator's new socket connects only after the pair view is on
      // screen: the view must still join the pair room once it connects.
      const releaseSocket = await holdPairSocket(creator.page);
      await openPairByLink(creator.page, pairId);
      await expect(
        creator.page.getByText("Waiting for partner to accept filters..."),
      ).toBeVisible();
      const creatorJoined = partnerJoinsRoom(partner.page);
      releaseSocket();
      await creatorJoined;
      const partnerGotAccepted = nextPairEvent(
        partner.page,
        "filters-accepted",
      );
      const creatorAcceptedToasts = await countNewToasts(
        creator.page,
        "Filters accepted!",
      );
      const partnerAcceptedToasts = await countNewToasts(
        partner.page,
        "Filters accepted!",
      );
      await acceptFiltersButton(partner.page).click();
      await expect(eventToast(creator.page, "Filters accepted!")).toHaveCount(
        1,
        { timeout: 15_000 },
      );
      await partnerGotAccepted;
      expect(await partnerAcceptedToasts()).toBe(0);
      expect(await creatorAcceptedToasts()).toBe(1);
      title = await currentTitle(partner.page);
      await expect(titleOnCard(creator.page)).toHaveText(title);
    });

    await test.step("4. both swipe right on the title; each sees one match toast", async () => {
      await swipe(creator.page, "right");
      await expect(titleOnCard(partner.page)).toHaveText(title);
      // The partner completes the match: the REST answer and match-found both
      // reach the partner's page before the toasts are counted.
      const partnerGotMatch = nextPairEvent(partner.page, "match-found");
      expect((await swipe(partner.page, "right")).matched).toBe(true);
      await partnerGotMatch;
      // Both at once: a toast closes itself after 5 s.
      await Promise.all(
        both.map(user =>
          expect(toastWithTitle(user.page, title)).toBeVisible(),
        ),
      );
      await Promise.all(
        both.map(user =>
          expect(toastWithTitle(user.page, title)).toHaveCount(1),
        ),
      );
      await Promise.all(
        both.map(user =>
          expect(
            toastWithTitle(user.page, title).locator("button button"),
          ).toHaveCount(0),
        ),
      );
      // Close only closes the toast: the page stays on the pair.
      await expect(creator.page).toHaveURL(/\?pair=/);
      await toastWithTitle(creator.page, title)
        .getByRole("button", { name: "Close", exact: true })
        .click();
      await expect(toastWithTitle(creator.page, title)).toHaveCount(0);
      await expect(creator.page).toHaveURL(/\?pair=/);
    });

    await test.step("5. the partner ends the session; both leave the swipe screen without a reload; only the creator gets the event toast", async () => {
      const partnerGotEnded = nextPairEvent(partner.page, "session-ended");
      const creatorEndedToasts = await countNewToasts(
        creator.page,
        "Swipe session ended",
      );
      const partnerEndedToasts = await countNewToasts(
        partner.page,
        "Swipe session ended",
      );
      await partner.page
        .getByRole("button", { name: "End Session", exact: true })
        .click();
      await expect(eventToast(creator.page, "Swipe session ended")).toHaveCount(
        1,
        { timeout: 15_000 },
      );
      await partnerGotEnded;
      expect(await partnerEndedToasts()).toBe(0);
      expect(await creatorEndedToasts()).toBe(1);
      for (const user of both) {
        await expect(swipeButton(user.page, "right")).toHaveCount(0);
        await expect(
          user.page.getByRole("button", { name: "End Session", exact: true }),
        ).toHaveCount(0);
      }
      // The partner who ended it is back on the pairs list.
      await expect(
        partner.page.getByRole("heading", { name: "Your Pairs", exact: true }),
      ).toBeVisible();
      await expect(
        partner.page.getByRole("heading", { name: creator.name, exact: true }),
      ).toBeVisible();
      // The creator stays on the open pair, now with the form for a new session.
      await expect(
        creator.page.getByRole("heading", {
          name: `Session with ${partner.name}`,
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        creator.page.getByRole("button", {
          name: "Start Swiping",
          exact: true,
        }),
      ).toBeVisible();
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

    await test.step("7. the partner starts a second session and the creator ends it; the partner, who ended the first one, gets one event toast", async () => {
      // The partner's tab keeps the record of its own end of the session for
      // 15 s at most (own-actions.ts). This step shows that the record is gone
      // after use only when the creator's end comes less than 15 s after the
      // partner's end in step 5; later, an expired record gives the same
      // result. No faster second end of the same kind exists: a new session
      // has to be started and accepted first.
      const partnerJoined = partnerJoinsRoom(creator.page);
      await openPair(partner);
      await partnerJoined;
      await startSession(partner);
      await acceptFiltersButton(creator.page).click();
      const secondTitle = await currentTitle(creator.page);
      await expect(titleOnCard(partner.page)).toHaveText(secondTitle);
      const creatorGotEnded = nextPairEvent(creator.page, "session-ended");
      const creatorEndedToasts = await countNewToasts(
        creator.page,
        "Swipe session ended",
      );
      const partnerEndedToasts = await countNewToasts(
        partner.page,
        "Swipe session ended",
      );
      await creator.page
        .getByRole("button", { name: "End Session", exact: true })
        .click();
      await expect(eventToast(partner.page, "Swipe session ended")).toHaveCount(
        1,
        { timeout: 15_000 },
      );
      await creatorGotEnded;
      expect(await creatorEndedToasts()).toBe(0);
      expect(await partnerEndedToasts()).toBe(1);
    });
  });
}
