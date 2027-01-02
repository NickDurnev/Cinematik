import type { Page } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import {
  acceptFiltersButton,
  controlPairSocket,
  countPairSockets,
  currentTitle,
  nextPairEvent,
  nextSocketReady,
  openPair,
  openPairByLink,
  openPairsPage,
  openPairTogether,
  type PairUser,
  pairUp,
  partnerJoinsRoom,
  reachSwipeScreen,
  sendPairRequest,
  startSession,
  titleOnCard,
} from "./helpers/pairs";
import { signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

// Every run starts from an empty database with Alice, Bob and Carol only.
test.beforeEach(() => {
  resetDb({ withCarol: true });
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
  // Before the first socket of Alice's page opens, so that step 3 can cut it.
  const aliceSocket = await controlPairSocket(aliceSession.page);
  await signIn(aliceSession.page, USERS.alice);
  await signIn(bobSession.page, USERS.bob);
  await openPairsPage(aliceSession.page);
  await openPairsPage(bobSession.page);

  const alice: PairUser = { page: aliceSession.page, name: USERS.alice.name };
  const bob: PairUser = { page: bobSession.page, name: USERS.bob.name };

  let pairId = "";

  await test.step("1. both reach the swipe screen: Bob opens the pair first, Alice second", async () => {
    ({ pairId } = await reachSwipeScreen(alice, bob));
  });

  await test.step("2. the user who arrived second and the user who arrived first both see the partner online", async () => {
    await expect(partnerStatus(alice, "Online")).toBeVisible();
    await expect(partnerStatus(bob, "Online")).toBeVisible();
  });

  await test.step("3. Alice's tab loses its connection: she sees Bob offline until it comes back", async () => {
    aliceSocket.drop();
    await expect(partnerStatus(alice, "Offline")).toBeVisible();
    // Alice's new socket joins the pair room again after the reconnect.
    const aliceJoined = partnerJoinsRoom(bob.page);
    aliceSocket.restore();
    await aliceJoined;
    await expect(partnerStatus(alice, "Online")).toBeVisible();
  });

  await test.step("4. Bob closes the app; Alice sees him offline", async () => {
    await bobSession.context.close();
    await expect(partnerStatus(alice, "Offline")).toBeVisible();
  });

  await test.step("5. Bob signs in again; each sees the other online", async () => {
    const bobAgain = await newUserContext();
    await signIn(bobAgain.page, USERS.bob);
    await expect(partnerStatus(alice, "Online")).toBeVisible();
    // The session is still active, so the pair opens on the swipe screen.
    await openPairByLink(bobAgain.page, pairId);
    await expect(
      partnerStatus({ page: bobAgain.page, name: bob.name }, "Online"),
    ).toBeVisible();
  });
});

/**
 * Records the socket.io frames that the page receives, on every socket of the
 * page. Call it before the page opens its first socket.
 */
function recordSocketFrames(page: Page): string[] {
  const frames: string[] = [];
  page.on("websocket", ws => {
    if (!new URL(ws.url()).pathname.startsWith("/socket.io")) {
      return;
    }
    ws.on("framereceived", frame => {
      frames.push(String(frame.payload));
    });
  });
  return frames;
}

/** The server events in recorded frames (`42/pairs,["name",payload]`). */
function serverEvents(frames: string[]): { name: string; payload: unknown }[] {
  return frames.flatMap(frame => {
    const start = frame.indexOf("[");
    if (!frame.startsWith("42") || start < 0) {
      return [];
    }
    const [name, payload] = JSON.parse(frame.slice(start)) as [string, unknown];
    return [{ name, payload }];
  });
}

// Presence goes to pair partners only. A pair accepted while both users are
// online shows each partner online to the other at once.
test("presence reaches pair partners only: Carol, who has no pair, gets no presence of Alice and Bob", async ({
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

  await test.step("1. Alice and Bob pair up while both are online and reach the swipe screen: each sees the other online, without a reload", async () => {
    await reachSwipeScreen(alice, bob);
    await expect(partnerStatus(alice, "Online")).toBeVisible();
    await expect(partnerStatus(bob, "Online")).toBeVisible();
  });

  await test.step("2. Alice closes the app; Bob sees her offline", async () => {
    await aliceSession.context.close();
    await expect(partnerStatus(bob, "Offline")).toBeVisible();
  });

  const carolSession = await newUserContext();
  const carol: PairUser = { page: carolSession.page, name: USERS.carol.name };
  const carolFrames = recordSocketFrames(carol.page);

  await test.step("3. Carol signs in and opens the pairs page: her socket gets an empty list of online users", async () => {
    await signIn(carol.page, USERS.carol);
    await openPairsPage(carol.page);
    const onlineLists = serverEvents(carolFrames)
      .filter(({ name }) => name === "online-users")
      .map(({ payload }) => payload);
    expect(onlineLists.length).toBeGreaterThan(0);
    for (const list of onlineLists) {
      expect(list).toEqual([]);
    }
  });

  await test.step("4. Alice signs in again; Bob sees her online", async () => {
    const aliceAgain = await newUserContext();
    alice.page = aliceAgain.page;
    await signIn(alice.page, USERS.alice);
    await expect(partnerStatus(bob, "Online")).toBeVisible();
    await openPairsPage(alice.page);
  });

  await test.step("5. Alice sends Carol a pair request: before it, Carol's socket got no user-online or user-offline", async () => {
    await sendPairRequest(alice, carol);
    // The request reaches Carol on the same socket, after any earlier frame.
    await expect(
      carol.page
        .getByRole("alert")
        .filter({ hasText: `${alice.name} wants to pair!` }),
    ).toBeVisible();
    const presence = serverEvents(carolFrames).filter(
      ({ name }) => name === "user-online" || name === "user-offline",
    );
    expect(presence).toEqual([]);
  });
});

// Sign-out closes the socket of the tab. A sign-in in the same tab, without a
// page load, connects it again.
test("Alice signs out: Bob sees her offline; she signs in again in the same tab and Bob sees her online", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);

  const aliceSession = await newUserContext();
  const bobSession = await newUserContext();
  // The sign-out opens the landing page, whose testimonials load avatars from
  // i.pravatar.cc. This route is registered after the guard, so it runs first:
  // it aborts the requests in the browser and they never reach the guard.
  await aliceSession.context.route("https://i.pravatar.cc/**", route =>
    route.abort("blockedbyclient"),
  );
  await signIn(aliceSession.page, USERS.alice);
  await signIn(bobSession.page, USERS.bob);
  await openPairsPage(aliceSession.page);
  await openPairsPage(bobSession.page);

  const alice: PairUser = { page: aliceSession.page, name: USERS.alice.name };
  const bob: PairUser = { page: bobSession.page, name: USERS.bob.name };

  await test.step("1. Alice and Bob reach the swipe screen: each sees the other online", async () => {
    await reachSwipeScreen(alice, bob);
    await expect(partnerStatus(alice, "Online")).toBeVisible();
    await expect(partnerStatus(bob, "Online")).toBeVisible();
  });

  await test.step("2. Alice signs out from the account menu: Bob sees her offline, without a reload", async () => {
    await alice.page.getByRole("button", { name: "Account settings" }).click();
    await alice.page.getByRole("menuitem", { name: "Logout" }).click();
    await expect(alice.page).not.toHaveURL(/\/app\//);
    await expect(partnerStatus(bob, "Offline")).toBeVisible();
  });

  await test.step("3. Alice signs in again from the landing page in the same tab: Bob sees her online", async () => {
    await alice.page
      .getByRole("button", { name: "Login", exact: true })
      .first()
      .click();
    await expect(alice.page).toHaveURL(/\/login$/);
    await alice.page
      .getByRole("textbox", { name: "Email" })
      .fill(USERS.alice.email);
    await alice.page.getByLabel("Password").fill(USERS.alice.password);
    await alice.page
      .getByRole("button", { name: "Login", exact: true })
      .click();
    await expect(alice.page).toHaveURL(/\/app\/home$/);
    await expect(partnerStatus(bob, "Online")).toBeVisible();
  });
});

// A session that ends because the refresh token is refused closes the socket
// of the tab, as a sign-out does.
test("Alice's refresh token is refused: her tab closes its socket and Bob sees her offline", async ({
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

  await test.step("1. Alice and Bob reach the swipe screen: each sees the other online", async () => {
    await reachSwipeScreen(alice, bob);
    await expect(partnerStatus(alice, "Online")).toBeVisible();
    await expect(partnerStatus(bob, "Online")).toBeVisible();
  });

  await test.step("2. the API refuses both tokens of Alice's tab", async () => {
    // The same names, host and path `/` as the cookies of the app, so these
    // values replace them. The refresh token cookie stays, so the route guard
    // lets the next page of the app open and the app asks for a refresh.
    const url = new URL("/", alice.page.url()).href;
    await aliceSession.context.addCookies(
      ["accessToken", "refreshToken"].map(name => ({
        name,
        value: "not-a-valid-token",
        url,
        sameSite: "Strict" as const,
      })),
    );
  });

  await test.step("3. Alice opens her profile from the account menu: the app opens the login page and Bob sees her offline, without a reload", async () => {
    await alice.page.getByRole("button", { name: "Account settings" }).click();
    await alice.page.getByRole("menuitem", { name: "Profile" }).click();
    await expect(alice.page).toHaveURL(/\/login$/);
    await expect(partnerStatus(bob, "Offline")).toBeVisible();
  });
});

// A pair event sent while a tab has no connection does not reach the tab: the
// tab reads the session again when its socket connects.
test("Alice's tab loses its connection while Bob accepts the filters: she reaches the swipe screen when it comes back", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);

  const aliceSession = await newUserContext();
  const bobSession = await newUserContext();
  // Before the first socket of Alice's page opens, so that step 2 can cut it.
  const aliceSocket = await controlPairSocket(aliceSession.page);
  await signIn(aliceSession.page, USERS.alice);
  await signIn(bobSession.page, USERS.bob);
  await openPairsPage(aliceSession.page);
  await openPairsPage(bobSession.page);

  const alice: PairUser = { page: aliceSession.page, name: USERS.alice.name };
  const bob: PairUser = { page: bobSession.page, name: USERS.bob.name };

  await test.step("1. Alice starts a session on the open pair; Bob can accept the filters", async () => {
    await pairUp(alice, bob);
    await openPairTogether(alice, bob);
    await startSession(alice);
    await expect(acceptFiltersButton(bob.page)).toBeVisible();
  });

  let title = "";

  await test.step("2. Alice's tab loses its connection; Bob accepts the filters and reaches the swipe screen", async () => {
    // The server has closed Alice's socket when Bob gets user-offline.
    const aliceOffline = nextPairEvent(bob.page, "user-offline");
    aliceSocket.drop();
    await aliceOffline;
    await acceptFiltersButton(bob.page).click();
    title = await currentTitle(bob.page);
    await expect(
      alice.page.getByText("Waiting for partner to accept filters..."),
    ).toBeVisible();
  });

  await test.step("3. the connection comes back: Alice reaches the swipe screen on Bob's title, without a reload", async () => {
    aliceSocket.restore();
    await expect(titleOnCard(alice.page)).toHaveText(title);
  });
});

// After the reconnect attempts end, the tab has no connection. The next view
// that uses the socket connects again, without a reload.
test("Alice's tab stops its reconnect attempts; opening the pair connects it again", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);

  const aliceSession = await newUserContext();
  const bobSession = await newUserContext();
  // Before the first socket of Alice's page opens, so that step 2 can cut it.
  const aliceSocket = await controlPairSocket(aliceSession.page);
  await signIn(aliceSession.page, USERS.alice);
  await signIn(bobSession.page, USERS.bob);
  await openPairsPage(aliceSession.page);
  await openPairsPage(bobSession.page);

  const alice: PairUser = { page: aliceSession.page, name: USERS.alice.name };
  const bob: PairUser = { page: bobSession.page, name: USERS.bob.name };

  await test.step("1. Alice and Bob pair up; both see the pair in the list", async () => {
    await pairUp(alice, bob);
  });

  await test.step("2. Alice's tab loses its connection and every reconnect attempt fails", async () => {
    aliceSocket.refuse();
    // WEBSOCKET_CONFIG.options.reconnectionAttempts in apps/web.
    await aliceSocket.refused(5);
    aliceSocket.restore();
  });

  await test.step("3. Alice opens the pair: her tab connects again, and Bob opening the pair reaches it", async () => {
    const aliceReady = nextSocketReady(alice.page);
    await openPair(alice);
    await aliceReady;
    // Alice's new socket is in the pair room: Bob's join reaches her tab.
    const bobJoined = partnerJoinsRoom(alice.page);
    await openPair(bob);
    await bobJoined;
  });
});

// Several components of the app layout use the socket hook; the page must
// still open one connection.
test("a page load opens one socket", async ({ newUserContext }) => {
  const { page } = await newUserContext();
  // The home page opens its own socket after sign-in; let it finish, so that
  // the count holds the sockets of the load only. The frame can arrive before
  // sign-in returns, so the listener starts when the socket opens.
  const homeSocketReady = new Promise<void>(resolve => {
    page.on("websocket", ws => {
      if (!new URL(ws.url()).pathname.startsWith("/socket.io")) {
        return;
      }
      ws.on("framereceived", frame => {
        if (String(frame.payload).includes('"online-users"')) {
          resolve();
        }
      });
    });
  });
  await signIn(page, USERS.alice);
  await homeSocketReady;
  const sockets = countPairSockets(page);
  await openPairsPage(page);
  expect(sockets()).toBe(1);
});
