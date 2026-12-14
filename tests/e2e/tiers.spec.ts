import { expect, test, type Browser } from "@playwright/test";
import { fillAboutMe, login, openFromMenu } from "./helpers";

/** Service tiers: each plan only opens what it includes. */

async function asCoach(browser: Browser, run: (page: import("@playwright/test").Page) => Promise<void>) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, "coach@goe.test");
  await run(page);
  await ctx.close();
}

async function setPlan(browser: Browser, player: RegExp, tier: string, name: string) {
  await asCoach(browser, async (page) => {
    await page.getByRole("link", { name: player }).first().click();
    await expect(page).toHaveURL(/\/coach\/athletes\//);
    await page.getByLabel("Plan", { exact: true }).selectOption(tier);
    await page.getByRole("button", { name: "Change plan" }).click();
    await expect(page.getByText(`Plan changed to ${name}.`)).toBeVisible();
  });
}

test("sign-up offers the three plans, and only plans with reminders ask for a mobile @mobile", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("radio", { name: /^No subscription Free profile/ })).toBeAttached();
  await expect(page.getByText("$9.99 / week")).toBeVisible();
  await expect(page.getByText("$79.99 / week")).toBeVisible();
  await expect(page.getByText("GOE Directed", { exact: true })).toBeVisible();
  await expect(page.getByText("Consultancy")).toHaveCount(0);

  await page.getByRole("radio", { name: /^No subscription Free profile/ }).check({ force: true });
  await expect(page.getByLabel("Mobile number")).toHaveCount(0);
  await page.getByRole("radio", { name: /^Tier 2 GOE Directed/ }).check({ force: true });
  await expect(page.getByLabel("Mobile number")).toBeVisible();

  // A link can preselect a plan.
  await page.goto("/register?plan=self_directed");
  await expect(page.getByRole("radio", { name: /^Tier 1 Self-directed/ })).toBeChecked();
});

test("a free-profile player only gets the profile, not the paid features", async ({ page }) => {
  await login(page, "tom@goe.test");
  await expect(page.getByRole("navigation", { name: "Main" }).first().getByRole("link")).toHaveText(["Dashboard", "Development", "Pathways"]);
  await expect(page.getByText("Add your mobile number")).toHaveCount(0);

  for (const [path, heading] of [
    ["/athlete/week", "The weekly schedule isn't part of your plan"],
    ["/athlete/week/new", "The weekly schedule isn't part of your plan"],
    ["/athlete/check-ins", "Weekly check-ins and journal isn't part of your plan"],
    ["/athlete/check-ins/new", "Weekly check-ins and journal isn't part of your plan"],
    ["/athlete/reminders", "Session reminders isn't part of your plan"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading }), path).toBeVisible();
  }

  await page.getByRole("link", { name: "See plans" }).click();
  await expect(page.getByRole("heading", { name: "My plan" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Free profile" }).getByText("Your plan")).toBeVisible();
  await expect(page.getByRole("region", { name: "GOE Directed" }).getByText("$79.99 / week")).toBeVisible();
  await expect(page.getByText("Every GOE client · profile and 20-minute intro call with a GOE consultant")).toBeVisible();
});

test("the coach changes a player's plan and their access follows straight away", async ({ page, browser }) => {
  // A new player joins on the free profile with the coach's code – no mobile needed.
  const email = `casey-${Date.now()}@goe.test`;
  await page.goto("/register");
  await page.getByText("I'm an athlete").click();
  await page.getByLabel("Full name").fill("Casey Free");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-good-password");
  await page.getByRole("radio", { name: /^No subscription Free profile/ }).check({ force: true });
  await page.getByLabel("Coach invite code (optional)").fill("GOEDEMO");
  await page.getByRole("button", { name: /Create account/ }).click();
  // New players fill in About me first.
  await expect(page).toHaveURL(/\/athlete\/about\?welcome=1$/);
  await fillAboutMe(page);
  await openFromMenu(page, "Development");
  await expect(page.getByRole("heading", { level: 1, name: "Player Development" })).toBeVisible();
  await expect(page.getByRole("link", { name: "This week's sessions" })).toHaveCount(0);
  await openFromMenu(page, "Pathways");
  await expect(page.getByRole("heading", { level: 1, name: "Pathways" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toHaveCount(0);

  // The coach sees the plan on the roster and moves Casey to Self-directed.
  await asCoach(browser, async (coach) => {
    const card = coach.getByRole("link", { name: /^Casey Free/ });
    await expect(card.getByText("Free profile")).toBeVisible();
    await expect(card.getByText("not on this plan")).toBeVisible();
  });
  await setPlan(browser, /^Casey Free/, "self_directed", "Self-directed");

  // Casey now has the schedule and check-ins – and is asked for a mobile for reminders.
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Main" }).first().getByRole("link")).toHaveText(["Dashboard", "Development", "Pathways", "Contacts", "Check-ins"]);
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toBeVisible();
  await openFromMenu(page, "Dashboard");
  await expect(page.getByText("Add your mobile number")).toBeVisible();
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "This week's sessions" }).click();
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  await page.getByLabel("Mobile number").fill("0491 570 313");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Add your mobile number")).toHaveCount(0);

  // And back to free: the schedule closes again.
  await setPlan(browser, /^Casey Free/, "free", "Free profile");
  await page.goto("/athlete/week");
  await expect(page.getByRole("heading", { name: "The weekly schedule isn't part of your plan" })).toBeVisible();
});

test("the end-of-block report is closed on the free profile – page and PDF", async ({ page, browser }) => {
  await login(page, "mia@goe.test");
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(page).toHaveURL(/\/report$/);
  const reportPath = new URL(page.url()).pathname;
  const pdfHref = (await page.getByRole("link", { name: "Download PDF" }).getAttribute("href"))!;

  await setPlan(browser, /^Mia Chen/, "free", "Free profile");
  await page.goto("/athlete/development");
  await expect(page.getByRole("heading", { name: "Return to play" })).toBeVisible();
  await expect(page.getByRole("link", { name: /End-of-block report/ })).toHaveCount(0);
  await page.goto(reportPath);
  await expect(page.getByRole("heading", { name: "The end-of-block report isn't part of your plan" })).toBeVisible();
  expect((await page.request.get(pdfHref)).status()).toBe(403);

  // The coach can still open it ("your consultant can still see and direct your work").
  await asCoach(browser, async (coach) => {
    expect((await coach.request.get(pdfHref)).status()).toBe(200);
  });

  await setPlan(browser, /^Mia Chen/, "self_directed", "Self-directed");
  expect((await page.request.get(pdfHref)).status()).toBe(200);
});

test("free players get a quiet nudge towards Self-directed, which they can hide", async ({ page }) => {
  await login(page, "tom@goe.test");
  const nudge = page.getByRole("complementary", { name: "Plan suggestion" });
  await expect(nudge).toContainText("Self-directed adds action steps, a weekly schedule");
  await nudge.getByRole("link", { name: "See plans" }).click();
  await expect(page.getByRole("region", { name: "Self-directed" }).getByText("Next step up")).toBeVisible();

  await page.goto("/athlete");
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("complementary", { name: "Plan suggestion" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("complementary", { name: "Plan suggestion" })).toHaveCount(0);
});

test("Self-directed players see their end-of-block call with their consultant, and a nudge towards GOE Directed", async ({ page }) => {
  await login(page, "mia@goe.test");
  // Mia's block ends within a week.
  const call = page.getByRole("region", { name: "End-of-block call" });
  await expect(call.getByRole("heading", { name: "Your end-of-block call is coming up" })).toBeVisible();
  await expect(call).toContainText("20-minute call with your consultant");
  await expect(page.getByRole("complementary", { name: "Plan suggestion" })).toContainText("GOE Directed adds a 30-minute call with your consultant every fortnight");

  await call.getByRole("link", { name: "See your report so far" }).click();
  await expect(page.getByText("Bring this report to your 20-minute end-of-block call with your consultant.")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Plan suggestion" })).toContainText("That's part of GOE Directed.");

  await page.goto("/athlete/plan");
  await expect(page.getByRole("region", { name: "Self-directed" })).toContainText("20-minute call with your consultant after each block");
  await expect(page.getByRole("region", { name: "GOE Directed" }).getByText("Next step up")).toBeVisible();
});

test("GOE Directed players get no nudges, and the coach sees who's due an end-of-block call", async ({ page, browser }) => {
  await login(page, "jordan@goe.test");
  await expect(page.getByRole("complementary", { name: "Plan suggestion" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "End-of-block call" })).toHaveCount(0);
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(page.getByText("Your consultant goes through this with you in your fortnightly calls.")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Plan suggestion" })).toHaveCount(0);

  await asCoach(browser, async (coach) => {
    const card = coach.getByRole("region", { name: "End-of-block calls" });
    await expect(card.getByRole("link", { name: /Mia Chen/ })).toContainText("Return to play");
    await expect(card.getByRole("link", { name: /Jordan Ellis/ })).toHaveCount(0);
  });
});
