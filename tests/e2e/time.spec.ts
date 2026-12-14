import { expect, test } from "@playwright/test";
import { login, openFromMenu } from "./helpers";

/** Fast-forward, targets, missed weeks and wording. */

test("fast-forward runs a block to the end: missed weeks show, and the report says finished", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await openFromMenu(page, "Development");
  // Week 3 of the pre-season block, weeks 1–2 checked in, week 4 still to come.
  await expect(page.getByRole("img", { name: "Ball security under pressure, week 4: still to come" })).toBeVisible();

  await page.getByRole("link", { name: "Your account" }).first().click();
  const card = page.getByRole("region", { name: "Fast-forward time" });
  await card.getByRole("button", { name: "+1 week" }).click();
  const banner = page.getByRole("status", { name: "Fast-forward" });
  await expect(banner).toContainText("Fast-forward is on.");
  await expect(banner).toContainText("7 days ahead");

  // A week later, week 3 was never checked in: it shows as missed, not "to come".
  await page.goto("/athlete/development");
  await expect(page.getByText("Week 4 of 4")).toBeVisible();
  await expect(page.getByRole("img", { name: "Ball security under pressure, week 3: missed" })).toBeVisible();

  // Past the end of the block: its report is "finished".
  await banner.getByRole("button", { name: "+1 week" }).click();
  await expect(banner).toContainText("14 days ahead");
  await page.getByRole("link", { name: "End-of-block report: Pre-season: run the team" }).click();
  await expect(page.getByText("Block finished", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "Ball security under pressure, week 4: missed" })).toBeVisible();

  await page.getByRole("status", { name: "Fast-forward" }).getByRole("button", { name: "Back to today" }).click();
  await expect(page.getByRole("status", { name: "Fast-forward" })).toHaveCount(0);
  await page.goto("/athlete/development");
  await expect(page.getByText("Week 3 of 4")).toBeVisible();
});

test("focus areas have an hours target, shown on the week and in the report", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await page.goto("/athlete/week");
  await expect(page.getByText("of 6 h").first()).toBeVisible();

  await page.goto("/athlete/development");
  await page.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(page.getByRole("heading", { name: "Time vs improvement" })).toBeVisible();
  await expect(page.getByText("% of target").first()).toBeVisible();

  // The target is set on the block.
  await page.goto("/athlete/development");
  await page.locator("#development").getByRole("link", { name: "Edit block" }).click();
  await expect(page.getByLabel("Hours target for the block").first()).toHaveValue("6");
});

test("players read 'you', coaches read 'the player', and the plan page says 'Talk to a GOE Consultant'", async ({ page, browser }) => {
  await login(page, "jordan@goe.test");
  await expect(page.getByText("Who you are as a player, and where you're at right now.")).toBeVisible();
  await openFromMenu(page, "Pathways");
  await expect(page.getByText("Where you're aiming to be in about three years", { exact: false })).toBeVisible();
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(page.getByText("Where you're aiming to be, the road there, and how far through the action steps you are.")).toBeVisible();
  await page.goto("/athlete/plan");
  await expect(page.getByText("Talk to a GOE Consultant – we can change your plan straight away", { exact: false })).toBeVisible();
  await expect(page.getByText("Grind Over Everything represents the player; commission-based")).toBeVisible();

  const ctx = await browser.newContext();
  const coach = await ctx.newPage();
  await login(coach, "coach@goe.test");
  await coach.getByRole("link", { name: /^Jordan Ellis/ }).first().click();
  await expect(coach.getByText("Who the player is, and where they're at right now.")).toBeVisible();
  await ctx.close();
});
