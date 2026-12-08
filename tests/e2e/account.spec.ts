import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/** "Delete my account". */

test("a player deletes their own test account @mobile", async ({ page }) => {
  const email = `dummy-${Date.now()}@goe.test`;
  await page.goto("/register");
  await page.getByText("I'm an athlete").click();
  await page.getByLabel("Full name").fill("Test Dummy");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("dummy-password");
  await page.getByRole("radio", { name: /^No subscription Free profile/ }).check({ force: true });
  await page.getByRole("button", { name: /Create account/ }).click();
  await expect(page).toHaveURL(/\/athlete\/about\?welcome=1$/);

  await page.getByRole("link", { name: "Your account" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  // Needs the right password and the tick.
  await page.getByLabel("Your password").fill("wrong-password");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("That password isn't right.")).toBeVisible();
  await expect(page.getByText("Tick the box to confirm.")).toBeVisible();

  await page.getByLabel("Your password").fill("dummy-password");
  await page.getByLabel("I understand my account and everything in it will be deleted for good.").check();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/login\?deleted=1$/);
  await expect(page.getByText("Your account has been deleted.")).toBeVisible();

  // It's really gone.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("dummy-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("That email and password don't match an account.")).toBeVisible();
});

test("demo player accounts can't be deleted", async ({ page }) => {
  await login(page, "mia@goe.test");
  await page.goto("/athlete/account");
  await expect(page.getByText("This is a demo account, so it can't be deleted", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete my account" })).toHaveCount(0);
});

test("the demo coach account can't be deleted", async ({ page }) => {
  await login(page, "coach@goe.test");
  await page.getByRole("link", { name: "Your account" }).first().click();
  await expect(page).toHaveURL(/\/coach\/account$/);
  await expect(page.getByText("This is a demo account, so it can't be deleted", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete my account" })).toHaveCount(0);
});
