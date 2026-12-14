import { expect, test, type Browser, type Page } from "@playwright/test";
import { login, openFromMenu } from "./helpers";

/** Runs `run` as the demo consultant, in a browser of their own. */
async function asCoach(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, "coach@goe.test");
  await run(page);
  await context.close();
}

/** YYYY-MM-DD, some days from now. */
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** GOE Platform – Version 3 Practice. */

const V3_LABEL = "GOE Platform · Version 3 Practice";
const v3Login = login;

test("the app is clearly labelled, and each part of the plan has its own page in the menu @mobile", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await expect(page).toHaveURL(/\/athlete$/);
  await expect(page).toHaveTitle(/GOE V3 Practice/);
  await expect(page.getByText(V3_LABEL)).toBeVisible();
  await expect(page.getByRole("img", { name: "G.O.E Next Level" }).first()).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link");
  await expect(menu).toHaveText(["Dashboard", "Development", "Pathways", "Contacts", "Check-ins"]);
  await expect(menu.filter({ hasText: "Dashboard" })).toHaveAttribute("aria-current", "page");

  // The dashboard: just the Player Profile and the archetype.
  await expect(page.locator("main h2")).toHaveText(["Identity"]);
  await expect(page.getByText("Combo Guard").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pre-season: run the team" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toHaveCount(0);
  // Check-ins are done from their own page, not the dashboard.
  await expect(page.getByRole("link", { name: /Check in for week/ })).toHaveCount(0);

  // Player Development: the training block, each focus area rated week by week.
  await openFromMenu(page, "Development");
  await expect(page).toHaveURL(/\/athlete\/development$/);
  await expect(page.getByRole("heading", { level: 1, name: "Player Development" })).toBeVisible();
  await expect(menu.filter({ hasText: "Development" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Pre-season: run the team" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Ball security under pressure" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Week 1" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Ball security under pressure, week 2: Trending up" })).toBeVisible();

  // Pathways: where Jordan is aiming to be in ~3 years, and the road there.
  await openFromMenu(page, "Pathways");
  await expect(page).toHaveURL(/\/athlete\/pathways$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pathways" })).toBeVisible();
  await expect(menu.filter({ hasText: "Pathways" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Starting point guard").first()).toBeVisible();
  await expect(page.getByText("A US college program (NCAA Division 1)").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toBeVisible();
  await expect(page.getByText("Earn a starting spot in the NBL1 East rotation by round 1").first()).toBeVisible();
  // The road there, as a flowchart, with the stage the most pressing goal is about highlighted.
  const road = page.getByRole("list", { name: "Roadmap, in order" });
  await expect(road.getByText("State U20 trials")).toBeVisible();
  await expect(road.locator('[aria-current="step"]')).toContainText("NBL1 East – round 1");
  await expect(road.locator('[aria-current="step"]')).toContainText("Most pressing");
  await expect(page.getByText("On the road to NBL1 East – round 1", { exact: false })).toBeVisible();
  // Players see Pathways; their consultant fills it in.
  await expect(page.locator("#pathways").getByRole("link", { name: "Edit" })).toHaveCount(0);

  // Contacts and Check-ins have their own pages too.
  await openFromMenu(page, "Contacts");
  await expect(page).toHaveURL(/\/athlete\/contacts$/);
  await expect(page.getByRole("heading", { level: 1, name: "Contact Register" })).toBeVisible();
  await openFromMenu(page, "Check-ins");
  await expect(page).toHaveURL(/\/athlete\/check-ins$/);
  await openFromMenu(page, "Dashboard");
  await expect(page).toHaveURL(/\/athlete$/);
});

test("a new athlete signs up and joins their coach with the invite code", async ({ page }) => {
  await page.goto("/register");
  await page.getByText("I'm an athlete").click();
  await page.getByLabel("Full name").fill("Riley Park");
  await page.getByLabel("Email").fill(`riley-${Date.now()}@goe.test`);
  await page.getByLabel("Password").fill("a-good-password");
  // Players need a mobile number: session reminders are texted to it.
  await page.getByRole("button", { name: /Create account/ }).click();
  await expect(page.getByText("Choose a plan.")).toBeVisible();
  // Self-directed includes reminders, so it needs a mobile number.
  await page.getByRole("radio", { name: /^Tier 1 Self-directed/ }).check({ force: true });
  await page.getByRole("button", { name: /Create account/ }).click();
  await expect(page.getByText("Enter your mobile number.")).toBeVisible();
  await page.getByLabel("Mobile number").fill("0491 570 110");
  await page.getByRole("button", { name: /Create account/ }).click();

  // First, About me – it has to be filled in before anything else. No skipping, and no menu yet.
  await expect(page).toHaveURL(/\/athlete\/about\?welcome=1$/);
  await expect(page.getByRole("heading", { name: "Welcome, Riley! Tell us about you" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Skip for now" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(0);
  await page.goto("/athlete");
  await expect(page).toHaveURL(/\/athlete\/about\?welcome=1$/);
  await page.goto("/athlete/week");
  await expect(page).toHaveURL(/\/athlete\/about\?welcome=1$/);
  for (const path of ["/athlete/development", "/athlete/pathways"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/athlete\/about\?welcome=1$/);
  }

  // Riley is 17, so their school and a parent or guardian are needed too.
  await page.getByLabel("Date of birth").fill("2009-05-20");
  await page.getByLabel("Instagram").fill("not a handle!");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("That doesn't look like an Instagram handle.", { exact: false })).toBeVisible();
  await expect(page.getByText("Enter your current club or team.")).toBeVisible();
  await expect(page.getByText("Pick at least one position.")).toBeVisible();
  await expect(page.getByText("Needed for players under 18.", { exact: true })).toHaveCount(3);
  await expect(page.getByLabel("Date of birth")).toHaveValue("2009-05-20");
  await page.getByLabel("Instagram").fill("https://www.instagram.com/riley.park.demo/");
  await page.getByLabel("X (Twitter)").fill("@rileypark_demo");
  await page.getByLabel("Where you're based").fill("Hornsby, NSW");
  await page.getByLabel("Height (cm)").fill("181");
  await page.getByLabel("Dominant hand").selectOption("right");
  await page.getByText("Point guard").click();
  await page.getByLabel("School", { exact: true }).fill("Demo High");
  await page.getByLabel("Year finishing school (class of)").fill("2027");
  await page.getByLabel("Current club or team(s)").fill("Hornsby U18");
  await page.getByLabel("Parent or guardian's name").fill("Alex Park");
  await page.getByLabel("Parent or guardian's mobile").fill("0491 570 156");
  await page.getByLabel("Parent or guardian's email").fill("alex.park@example.com");
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page).toHaveURL(/\/athlete\?saved=details$/);
  await expect(page.getByText("Details saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hey Riley" })).toBeVisible();
  await expect(page.getByText("Tell us about you")).toHaveCount(0);
  await expect(page.getByText("Set up the plan in this order")).toBeVisible();

  await page.getByLabel("Coach invite code").fill("goedemo");
  await page.getByRole("button", { name: "Link coach" }).click();
  await expect(page.getByText("You're now linked with your coach.", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Coach invite code")).toHaveCount(0);
});

test("athlete's weekly check-in rates every focus area and has a journal", async ({ page }) => {
  await v3Login(page, "jordan@goe.test");
  await page.goto("/athlete/check-ins/new");
  await expect(page.getByRole("heading", { name: "Week 3 check-in" })).toBeVisible();

  await expect(page.getByLabel("What happened? (optional)")).toHaveCount(0);
  await page.getByLabel("Journal").fill("Zero turnovers against the press on Tuesday");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Rate every focus area for the week.")).toBeVisible();
  await expect(page.getByLabel("Journal")).toHaveValue("Zero turnovers against the press on Tuesday");

  for (const radio of await page.getByRole("radio", { name: "Trending up" }).all()) await radio.check({ force: true });
  await page.getByRole("button", { name: "Save check-in" }).click();

  await expect(page).toHaveURL(/\/athlete\/check-ins\?saved=3/);
  await expect(page.getByText("Week 3 check-in saved.")).toBeVisible();
  await expect(page.getByText("Zero turnovers against the press on Tuesday")).toBeVisible();

  // The new ratings show on Player Development's week-by-week grid.
  await page.goto("/athlete/development");
  await expect(page.getByRole("img", { name: "Catch & shoot rhythm, week 3: Trending up" })).toBeVisible();
});

test("athlete ticks off an action step on Pathways, and the consultant editing the steps keeps the tick", async ({ page, browser }) => {
  await v3Login(page, "jordan@goe.test");
  await openFromMenu(page, "Pathways");
  const step = page.getByRole("checkbox", { name: /Step 3: Weekly film with my consultant/ });
  await expect(step).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("Due", { exact: false }).first()).toBeVisible();
  await step.click();
  await expect(page.getByText("3/5 done")).toBeVisible();
  // Done steps fold away under "Show done".
  await page.reload();
  await page.getByText("Show done (3)").click();
  await expect(page.getByRole("checkbox", { name: /Step 3: Weekly film with my consultant/ })).toHaveAttribute("aria-checked", "true");

  // The goals and steps are the consultant's to change.
  await page.goto("/athlete/goals");
  await expect(page).toHaveURL(/\/athlete\/pathways$/);
  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /^Jordan Ellis/ }).first().click();
    await coach.getByRole("navigation", { name: "Athlete sections" }).getByRole("link", { name: "Pathways" }).click();
    await coach.locator("#pathways").getByRole("link", { name: "Edit" }).last().click();
    await expect(coach).toHaveURL(/\/coach\/athletes\/[^/]+\/goals$/);
    await expect(coach.getByRole("checkbox")).toHaveCount(0);
    await expect(coach.getByLabel("Step 3 due date").first()).not.toHaveValue("");
    await coach.getByRole("button", { name: "Save goals" }).click();
    await expect(coach.getByText("Action Steps saved.")).toBeVisible();
  });
  await page.reload();
  await page.getByText("Show done (3)").click();
  await expect(page.getByRole("checkbox", { name: /Step 3: Weekly film with my consultant/ })).toHaveAttribute("aria-checked", "true");
});

test("action steps show when they're due, and late ones say overdue", async ({ page }) => {
  await v3Login(page, "jordan@goe.test");
  await openFromMenu(page, "Pathways");
  await expect(page.getByText("Overdue · was due", { exact: false })).toBeVisible();
  await expect(page.getByText(/^Show done \(\d+\)$/).first()).toBeVisible();
});

test("blocks run Monday to Sunday, in whole weeks, and can't overlap", async ({ page }) => {
  // The demo's current block runs through today.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
  await v3Login(page, "jordan@goe.test");
  await page.goto("/athlete/blocks/new");
  await expect(page.getByLabel("Length")).toHaveValue("4");
  await page.getByLabel("Block name").fill("Clashing block");
  await page.getByLabel("First week (starts on the Monday)").fill(today);
  await page.getByRole("button", { name: "Create block" }).click();
  await expect(page.getByText(/Overlaps "Pre-season: run the team"/)).toBeVisible();

  // Any day snaps to that week's Monday, and the block ends on a Sunday.
  await page.getByLabel("First week (starts on the Monday)").fill("2030-01-03"); // a Thursday
  await expect(page.getByLabel("First week (starts on the Monday)")).toHaveValue("2029-12-31");
  await page.getByLabel("Length").selectOption("2");
  await expect(page.getByText("Mon, 31 Dec → Sun, 13 Jan", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/\/athlete\/blocks\/new/);
});

test("a new athlete sets up their whole plan from scratch, and their consultant maps out Pathways", async ({ page, browser }) => {
  await v3Login(page, "tom@goe.test");
  await expect(page.getByText("Set up the plan in this order")).toBeVisible();
  await expect(page.getByRole("link", { name: /Identity\s*Do this next/ })).toBeVisible();
  // Tom is on the free profile: three parts to set up, and no Action Steps.
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toHaveCount(0);
  // Each part opens once the one before it is done. Pathways is filled in by their consultant.
  await expect(page.getByLabel(/locked until the step before it is done/)).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Player Development/ })).toHaveCount(0);
  await expect(page.getByText(/Pathways\s*Your consultant does this/)).toBeVisible();
  await openFromMenu(page, "Development");
  await expect(page.getByRole("link", { name: "New block" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Do Identity first" })).toHaveCount(1);
  await openFromMenu(page, "Pathways");
  await expect(page.getByText("Your consultant maps this out with you", { exact: false })).toBeVisible();
  await page.goto("/athlete/roadmap");
  await expect(page).toHaveURL(/\/athlete\/pathways$/);
  await expect(page.getByLabel("Team", { exact: true })).toHaveCount(0);
  await page.goto("/athlete/blocks/new");
  await expect(page.getByRole("heading", { name: "Do Identity first" })).toBeVisible();
  await page.getByRole("link", { name: "Go to Identity" }).click();
  await expect(page).toHaveURL(/\/athlete\/profile$/);

  // 1. Identity.
  await page.getByLabel("Primary archetype").selectOption({ label: "Rim Protector" });
  await page.getByText("Off-season", { exact: true }).click();
  await page.getByText("Coming back from injury", { exact: true }).click();
  await page.getByLabel("Anything else about right now?").fill("Wrist is in a brace for two more weeks.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Identity saved.")).toBeVisible();
  await expect(page.getByText("Rim Protector")).toBeVisible();
  await expect(page.getByText("Wrist is in a brace for two more weeks.")).toBeVisible();

  // 2. Player Development: a training block with four open-ended focus areas (the max).
  await page.getByRole("link", { name: /Player Development\s*Do this next/ }).click();
  await expect(page).toHaveURL(/\/athlete\/blocks\/new$/);
  await page.getByLabel("Block name").fill("Off-season strength");
  const names = ["Vertical jump", "Left-hand hook", "Rim protection timing", "Footwork in the post"];
  for (const [i, name] of names.entries()) {
    if (i > 0) await page.getByRole("button", { name: "Add focus area" }).click();
    await page.getByLabel(`Focus area ${i + 1}`, { exact: true }).fill(name);
  }
  await expect(page.getByRole("button", { name: "4 is the max" })).toBeDisabled();
  await page.getByRole("button", { name: "Create block" }).click();
  await expect(page).toHaveURL(/\/athlete\/development\?saved=block$/);
  await expect(page.getByText("Training block saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Off-season strength" })).toBeVisible();
  await expect(page.getByText("Next review:", { exact: false })).toContainText("Mid-block review");
  for (const name of names) await expect(page.getByRole("rowheader", { name })).toBeVisible();
  // On the free profile each week lists the focus areas only – no sessions to plan or log.
  const thisWeek = page.locator("#development details[open]");
  await expect(thisWeek.getByText("Vertical jump", { exact: true })).toBeVisible();
  await expect(thisWeek.locator("table")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open the week planner" })).toHaveCount(0);
  await expect(page.getByText("Planning sessions week by week, and leaving feedback on each one, is part of the Self-directed and GOE Directed plans.")).toBeVisible();

  // 3. Pathways: their consultant sets the team, role and year, and the stages of the road there.
  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /^Tom Okafor/ }).first().click();
    await coach.getByRole("navigation", { name: "Athlete sections" }).getByRole("link", { name: "Pathways" }).click();
    await coach.locator("#pathways").getByRole("link", { name: "Set the roadmap" }).click();
    // It's a 3-year roadmap: the years start three years from now.
    const thisYear = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric" }).format(new Date()));
    await expect(coach.getByLabel("By")).toHaveValue(String(thisYear + 3));
    await expect(coach.getByLabel("By").locator("option").first()).toHaveText(String(thisYear + 3));
    await coach.getByLabel("Team", { exact: true }).fill("Sydney Kings");
    await coach.getByLabel("Role in that team").fill("Starting centre");
    await coach.getByLabel("Stage 1 date").fill(inDays(60));
    await coach.getByLabel("Stage 1", { exact: true }).fill("Preparing for the U16 state trials");
    await coach.getByRole("button", { name: "Add a stage" }).click();
    await coach.getByLabel("Stage 2 date").fill(inDays(120));
    await coach.getByLabel("Stage 2", { exact: true }).fill("U16 state trials");
    await coach.getByLabel("The most pressing goal is about this stage").last().check();
    await coach.getByRole("button", { name: "Save roadmap" }).click();
    await expect(coach).toHaveURL(/\/coach\/athletes\/[^/]+\/pathways\?saved=roadmap$/);
    await expect(coach.getByText("Pathways saved.")).toBeVisible();
  });
  await openFromMenu(page, "Pathways");
  await expect(page.getByText("Sydney Kings").first()).toBeVisible();
  await expect(page.getByText("Starting centre").first()).toBeVisible();
  const road = page.getByRole("list", { name: "Roadmap, in order" });
  // In order: now, each stage by date, then where Tom is aiming to be in about three years.
  await expect(road.getByRole("listitem")).toHaveText([/^Now/, /Preparing for the U16 state trials/, /U16 state trials/, /In about 3 years/]);
  await expect(road.locator('[aria-current="step"]')).toHaveText(/Most pressing\s*U16 state trials/);

  // Everything on the free profile is set up, so the getting-started guide is gone.
  await openFromMenu(page, "Dashboard");
  await expect(page.getByText("Set up the plan in this order")).toHaveCount(0);

  // Action Steps aren't part of the free profile, and goals are the consultant's to set.
  await page.goto("/athlete/goals");
  await expect(page).toHaveURL(/\/athlete\/pathways$/);
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toHaveCount(0);
});

test("coach sees review points and leaves feedback on a check-in", async ({ page }) => {
  await v3Login(page, "coach@goe.test");
  await expect(page).toHaveURL(/\/coach$/);
  await expect(page.getByText(V3_LABEL)).toBeVisible();
  await expect(page.getByText("GOEDEMO")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review points coming up" })).toBeVisible();
  await expect(page.getByText("End-of-block review · Return to play")).toBeVisible();
  await expect(page.getByText("Starting wing and lockdown defender, Australian U20 women's national team", { exact: false })).toBeVisible();
  // Each player card shows the next stage on the roadmap.
  await expect(page.getByText(/U18 Championship – game 1 – .* \(most pressing\)/)).toBeVisible();

  await page.getByRole("link", { name: /^Mia Chen Week 3/ }).click();
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/]+\/check-ins$/);
  await expect(page.getByText("Forgot about the ankle for most of Thursday's session.", { exact: false })).toBeVisible();
  await page.getByLabel("Leave feedback").first().fill("That's the sign we wanted. Full scrimmage next week.");
  await page.getByRole("button", { name: "Send feedback" }).first().click();
  await expect(page.getByText("Feedback sent.")).toBeVisible();

  // The coach has the same pages as the player, as tabs, and can't submit check-ins.
  const tabs = page.getByRole("navigation", { name: "Athlete sections" }).getByRole("link");
  await expect(tabs).toHaveText(["Dashboard", "Development", "Pathways", "Contacts", "Check-ins"]);
  await expect(tabs.filter({ hasText: "Check-ins" })).toHaveAttribute("aria-current", "page");
  for (const [tab, heading] of [
    ["Dashboard", "Identity"],
    ["Development", "Player Development"],
    ["Pathways", "Pathways"],
    ["Contacts", "Contact Register"],
  ]) {
    await tabs.filter({ hasText: tab }).click();
    await expect(tabs.filter({ hasText: tab })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("main h2").first()).toHaveText(heading);
  }
  await expect(page.getByRole("link", { name: /Check in for week/ })).toHaveCount(0);
});

test("each role stays in its own area", async ({ page }) => {
  await v3Login(page, "jordan@goe.test");
  await page.goto("/coach");
  await expect(page).toHaveURL(/\/athlete$/);
  const response = await page.goto("/athlete/blocks/not-a-real-block");
  expect(response?.status()).toBe(404);
});
