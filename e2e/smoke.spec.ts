import { type BrowserContext, expect, type Page, test } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { blockOutside } from "./helpers/network";
import { accessToken, signIn } from "./helpers/sign-in";
import { type E2EUser, USERS } from "./helpers/users";

const API = "http://localhost:8090";

test.beforeAll(() => {
  resetDb();
});

interface Session {
  context: BrowserContext;
  page: Page;
  outside: string[];
}

test("Alice and Bob sign in in two browser contexts", async ({
  browser,
  request,
}) => {
  const sessions: Session[] = [];
  for (const user of [USERS.alice, USERS.bob] as E2EUser[]) {
    const context = await browser.newContext();
    const outside = await blockOutside(context);
    const page = await context.newPage();
    await signIn(page, user);
    sessions.push({ context, page, outside });
  }

  const [alice, bob] = sessions;
  for (const [{ page }, user] of [
    [alice, USERS.alice],
    [bob, USERS.bob],
  ] as const) {
    // The app bar shows the user only as the avatar initial in the account button.
    await expect(
      page.getByRole("button", { name: "Account settings" }),
    ).toHaveText(user.name[0]);

    const profile = await request.get(`${API}/profile`, {
      headers: { Authorization: `Bearer ${await accessToken(page)}` },
    });
    expect(profile.status()).toBe(200);
    expect((await profile.json()).data).toMatchObject({
      name: user.name,
      email: user.email,
    });
  }

  const pairs = await request.get(`${API}/pairs`, {
    headers: { Authorization: `Bearer ${await accessToken(alice.page)}` },
  });
  expect(pairs.status()).toBe(200);
  expect((await pairs.json()).data).toEqual([]);

  for (const { context, outside } of sessions) {
    expect(outside, "requests that left localhost").toEqual([]);
    await context.close();
  }
});
