import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/** Players a consultant adds and looks after themselves: no email, no login. */

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());

test("a consultant adds a player they manage, fills in their plan, and removes them", async ({ page }) => {
  const name = `Casey Managed ${Date.now() % 100000}`;
  await login(page, "coach@goe.test");

  // Just a name – no email, and no plan to pick.
  await page.getByLabel("Player's name").fill(name);
  await expect(page.getByLabel("Their plan")).toHaveCount(0);
  await page.getByRole("button", { name: "Add player" }).click();
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/?]+\?saved=player-added$/);
  await expect(page.getByText("Player added.", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Managed by you · no login, no reminders")).toBeVisible();
  // Full access to everything, and no plan to change.
  await expect(page.getByText("Full access", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Change plan" })).toHaveCount(0);
  const base = new URL(page.url()).pathname;

  // The plan is set up in order: Identity first, then a training block starting this week.
  await page.goto(`${base}/blocks/new`);
  await expect(page.getByRole("heading", { name: "Do Identity first" })).toBeVisible();
  await page.getByRole("link", { name: "Go to Identity" }).click();
  await page.getByLabel("Primary archetype").selectOption({ label: "Rim Protector" });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Identity saved.")).toBeVisible();
  await page.goto(`${base}/blocks/new`);
  await page.getByLabel("Block name").fill("Managed block");
  await page.getByLabel("First week (starts on the Monday)").fill(today());
  await page.getByLabel("Focus area 1", { exact: true }).fill("Ball screen reads");
  await page.getByRole("button", { name: "Create block" }).click();
  await expect(page.getByText("Training block saved.")).toBeVisible();

  // The consultant does the weekly check-in for them, from the Check-ins tab.
  await expect(page.getByRole("link", { name: /Check in for week/ })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Athlete sections" }).getByRole("link", { name: "Check-ins" }).click();
  await page.getByRole("link", { name: "Check in for week 1" }).click();
  await expect(page).toHaveURL(new RegExp(`${base}/check-ins/new$`));
  await expect(page.getByRole("heading", { name: `Weekly check-in for ${name}` })).toBeVisible();
  await page.getByRole("radio", { name: "Trending up" }).check({ force: true });
  await page.getByLabel("Journal").fill("Called every screen in Thursday's scrimmage.");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page).toHaveURL(new RegExp(`${base}/check-ins\\?saved=1$`));
  await expect(page.getByText("Week 1 check-in saved.")).toBeVisible();
  await expect(page.getByText("Called every screen in Thursday's scrimmage.")).toBeVisible();

  // …and plans and logs their sessions. No reminders for them.
  await page.goto(`${base}/week`);
  await expect(page.getByText("Reminders by email and text", { exact: false })).toHaveCount(0);
  await page.goto(`${base}/week/new?date=${today()}`);
  await page.getByText("Workout", { exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("E2E managed session");
  await page.getByRole("button", { name: "Add to their week" }).click();
  await expect(page.getByText("Session added to the week.")).toBeVisible();
  await page.getByRole("link", { name: /E2E managed session/ }).click();
  await page.getByRole("button", { name: "Save log" }).click();
  await expect(page).toHaveURL(/saved=logged/);
  await expect(page.getByRole("link", { name: /E2E managed session/ })).toContainText("Logged");

  // On the roster, marked as managed – and their check-ins aren't waiting for the consultant's own feedback.
  await page.goto("/coach");
  const card = page.getByRole("link", { name: new RegExp(name) }).last();
  await expect(card).toContainText("Managed by you");
  await expect(card).toContainText("Full access");
  await expect(page.getByRole("link", { name: new RegExp(`${name} Week 1`) })).toHaveCount(0);

  // Remove them.
  await card.click();
  await page.getByRole("button", { name: "Remove player" }).click();
  await expect(page.getByText("Tick the box to confirm.")).toBeVisible();
  await page.getByLabel(`I understand ${name} and everything in their plan will be deleted for good.`).check();
  await page.getByRole("button", { name: "Remove player" }).click();
  await expect(page).toHaveURL(/\/coach\?removed=1$/);
  await expect(page.getByText("Player removed.")).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(name) })).toHaveCount(0);
});

test("players who signed up themselves still check in and plan for themselves", async ({ page }) => {
  await login(page, "coach@goe.test");
  await page.getByRole("link", { name: /Jordan Ellis/ }).last().click();
  const base = new URL(page.url()).pathname;
  await expect(page.getByText("jordan@goe.test")).toBeVisible();
  await expect(page.getByRole("link", { name: /Check in for week/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove player" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Change plan" })).toBeVisible();

  const checkIn = await page.goto(`${base}/check-ins/new`);
  expect(checkIn?.status()).toBe(404);
  const newSession = await page.goto(`${base}/week/new`);
  expect(newSession?.status()).toBe(404);
});
