import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { accessToken, signIn } from "./helpers/sign-in";
import { type E2EUser, USERS } from "./helpers/users";

const API = "http://localhost:8090";

test.beforeEach(() => {
  resetDb();
});

test("Alice and Bob sign in in two browser contexts", async ({
  newUserContext,
  request,
}) => {
  const alice = await newUserContext();
  const bob = await newUserContext();
  const sessions = [
    [alice.page, USERS.alice],
    [bob.page, USERS.bob],
  ] as const;

  for (const [page, user] of sessions) {
    await signIn(page, user as E2EUser);
  }

  for (const [page, user] of sessions) {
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
});
