import type { Page } from "@playwright/test";

import { resetDb } from "./helpers/db";
import { expect, test } from "./helpers/fixtures";
import { signIn } from "./helpers/sign-in";
import { USERS } from "./helpers/users";

const PROFILE_PAGE = "/app/profile";
const NEW_PASSWORD = "NewPassword456";
const WRONG_PASSWORD = "WrongPassword789";
const AVATAR_HOST = "i.pravatar.cc";

/**
 * The password fields of the profile form, by their exact accessible names
 * (the label text of a required field also holds the asterisk).
 */
function passwordField(
  page: Page,
  label: "Current Password" | "New Password" | "Confirm New Password",
) {
  return page.getByRole("textbox", { name: label, exact: true });
}

function saveButton(page: Page) {
  return page.getByRole("button", { name: "Save Changes", exact: true });
}

/** Opens the profile page and waits until the form shows the user's e-mail. */
async function openProfilePage(page: Page, email: string) {
  await page.goto(PROFILE_PAGE);
  await expect(
    page.getByRole("heading", { name: "Profile Settings", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(email);
}

// Every test starts from an empty database with Alice and Bob only: the
// password that this scenario changes does not reach another test.
test.beforeEach(() => {
  resetDb();
});

test("a password change asks for the current password", async ({
  newUserContext,
}) => {
  test.setTimeout(60_000);
  const { context, page } = await newUserContext();
  // The sign-out opens the landing page, whose testimonials load avatars from
  // i.pravatar.cc. The route aborts them on this machine, after the guard.
  await context.route(`https://${AVATAR_HOST}/**`, route =>
    route.abort("blockedbyclient"),
  );
  await signIn(page, USERS.alice);

  await test.step("1. Alice opens the profile: no current password field", async () => {
    await openProfilePage(page, USERS.alice.email);
    await expect(passwordField(page, "New Password")).toBeVisible();
    await expect(passwordField(page, "Current Password")).toHaveCount(0);
  });

  await test.step("2. a new password shows the current password field, which is required", async () => {
    await passwordField(page, "New Password").fill(NEW_PASSWORD);
    await passwordField(page, "Confirm New Password").fill(NEW_PASSWORD);
    const current = passwordField(page, "Current Password");
    await expect(current).toBeVisible();
    await expect(current).toHaveAttribute("required", "");
    await expect(current).toHaveAttribute("autocomplete", "current-password");

    // The browser keeps the form from being sent while a required field is empty.
    const profileUpdates: string[] = [];
    page.on("request", request => {
      if (request.method() === "PATCH" && request.url().endsWith("/profile")) {
        profileUpdates.push(request.url());
      }
    });
    await saveButton(page).click();
    await expect
      .poll(() =>
        current.evaluate(
          input => (input as HTMLInputElement).validity.valueMissing,
        ),
      )
      .toBe(true);

    // A value typed and cleared again shows the form's own message.
    await current.fill("x");
    await current.fill("");
    await expect(
      page.getByText(
        "Enter your current password to change the password or the e-mail.",
      ),
    ).toBeVisible();
    expect(profileUpdates).toEqual([]);
  });

  await test.step("3. a wrong current password shows the API message; Alice stays signed in", async () => {
    await passwordField(page, "Current Password").fill(WRONG_PASSWORD);
    await saveButton(page).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "The current password is not correct." }),
    ).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${PROFILE_PAGE}$`));
    await expect(passwordField(page, "Current Password")).toHaveValue(
      WRONG_PASSWORD,
    );
    await expect(passwordField(page, "New Password")).toHaveValue(NEW_PASSWORD);
    await expect(
      page.getByRole("button", { name: "Account settings" }),
    ).toHaveText(USERS.alice.name[0]);
  });

  await test.step("4. the right current password saves the new password", async () => {
    await passwordField(page, "Current Password").fill(USERS.alice.password);
    await saveButton(page).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Profile updated successfully" }),
    ).toBeVisible();
  });

  await test.step("5. Alice signs out and signs in with the new password", async () => {
    await page.getByRole("button", { name: "Account settings" }).click();
    await page.getByRole("menuitem", { name: "Logout" }).click();
    await expect(page).not.toHaveURL(/\/app\//);
    await signIn(page, { ...USERS.alice, password: NEW_PASSWORD });
  });
});
