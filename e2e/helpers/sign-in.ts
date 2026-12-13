import { expect, type Page } from "@playwright/test";

import type { E2EUser } from "./users";

/** Signs in through the login form and waits for the home page. */
export async function signIn(page: Page, user: E2EUser): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Email" }).fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/home$/);
}

/** The access token cookie that the app set at sign-in. */
export async function accessToken(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const token = cookies.find(cookie => cookie.name === "accessToken")?.value;
  if (!token) {
    throw new Error("No accessToken cookie: the user is not signed in");
  }
  return token;
}
