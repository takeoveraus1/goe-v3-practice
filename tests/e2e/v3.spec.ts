import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/** GOE Platform – Version 3 Practice. */

const V3_LABEL = "GOE Platform · Version 3 Practice";
const v3Login = login;

test("the app is clearly labelled and the dashboard is stacked in the agreed order @mobile", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await expect(page).toHaveURL(/\/athlete$/);
  await expect(page).toHaveTitle(/GOE V3 Practice/);
  await expect(page.getByText(V3_LABEL)).toBeVisible();
  await expect(page.getByRole("img", { name: "G.O.E Next Level" }).first()).toBeVisible();
  // Identity → Player Development → Pathways → Contact Register, one under the other – the same as the menu.
  await expect(page.locator("main h2")).toHaveText(["Identity", "Player Development", "Pathways", "Contact Register"]);
  const menu = page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link");
  await expect(menu).toHaveText(["Identity", "Development", "Pathways", "Contacts", "Check-ins"]);
  // The menu jumps to each section, and lights up the one on screen.
  await menu.filter({ hasText: "Pathways" }).click();
  await expect(page).toHaveURL(/\/athlete#pathways$/);
  await expect(page.locator("#pathways")).toBeInViewport();
  await expect(menu.filter({ hasText: "Pathways" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toBeVisible();
  // Check-ins are done from their own tab, not the dashboard.
  await expect(page.getByRole("link", { name: /Check in for week/ })).toHaveCount(0);
  await expect(page.getByText("Combo Guard").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pre-season: run the team" })).toBeVisible();
  // Each focus area rated week by week.
  await expect(page.getByRole("rowheader", { name: "Ball security under pressure" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Week 1" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Ball security under pressure, week 2: Trending up" })).toBeVisible();
  // Where Jordan is aiming to be in ~3 years.
  await expect(page.getByText("Starting point guard")).toBeVisible();
  await expect(page.getByText("A US college program (NCAA Division 1)").first()).toBeVisible();
  await expect(page.getByText("Earn a starting spot in the NBL1 East rotation by round 1").first()).toBeVisible();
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

  // The new ratings show on the dashboard's week-by-week grid.
  await page.goto("/athlete");
  await expect(page.getByRole("img", { name: "Catch & shoot rhythm, week 3: Trending up" })).toBeVisible();
});

test("athlete ticks off an action step on the dashboard, and editing the steps keeps the tick", async ({ page }) => {
  await v3Login(page, "jordan@goe.test");
  const step = page.getByRole("checkbox", { name: /Step 3: Weekly film with my consultant/ });
  await expect(step).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("Due", { exact: false }).first()).toBeVisible();
  await step.click();
  await expect(page.getByText("3/5 done")).toBeVisible();
  // Done steps fold away under "Show done".
  await page.reload();
  await page.getByText("Show done (3)").click();
  await expect(page.getByRole("checkbox", { name: /Step 3: Weekly film with my consultant/ })).toHaveAttribute("aria-checked", "true");

  await page.goto("/athlete/goals");
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByLabel("Step 3 due date").first()).not.toHaveValue("");
  await page.getByRole("button", { name: "Save goals" }).click();
  await expect(page.getByText("Action Steps saved.")).toBeVisible();
  await page.getByText("Show done (3)").click();
  await expect(page.getByRole("checkbox", { name: /Step 3: Weekly film with my consultant/ })).toHaveAttribute("aria-checked", "true");
});

test("action steps show when they're due, and late ones say overdue", async ({ page }) => {
  await v3Login(page, "jordan@goe.test");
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

test("a new athlete sets up their whole plan from scratch", async ({ page }) => {
  await v3Login(page, "tom@goe.test");
  await expect(page.getByText("Set up the plan in this order")).toBeVisible();
  await expect(page.getByRole("link", { name: /Identity\s*Do this next/ })).toBeVisible();
  // Tom is on the free profile: three parts to set up, and no Action Steps.
  await expect(page.getByRole("heading", { name: "Most pressing goal and action steps" })).toHaveCount(0);
  // Each part opens once the one before it is done.
  await expect(page.getByLabel(/locked until the step before it is done/)).toHaveCount(2);
  await expect(page.getByRole("link", { name: /^Player Development/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "New block" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Do Identity first" })).toHaveCount(2);
  await page.goto("/athlete/roadmap");
  await expect(page.getByRole("heading", { name: "Do Identity first" })).toBeVisible();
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
  await expect(page.getByRole("link", { name: /Player Development\s*Do this next/ })).toBeVisible();
  await page.getByRole("link", { name: "New block" }).click();
  await page.getByLabel("Block name").fill("Off-season strength");
  const names = ["Vertical jump", "Left-hand hook", "Rim protection timing", "Footwork in the post"];
  for (const [i, name] of names.entries()) {
    if (i > 0) await page.getByRole("button", { name: "Add focus area" }).click();
    await page.getByLabel(`Focus area ${i + 1}`, { exact: true }).fill(name);
  }
  await expect(page.getByRole("button", { name: "4 is the max" })).toBeDisabled();
  await page.getByRole("button", { name: "Create block" }).click();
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

  // 3. Pathways: team, role and year, plus a milestone.
  await expect(page.getByRole("link", { name: /Pathways\s*Do this next/ })).toBeVisible();
  await page.goto("/athlete/roadmap");
  // It's a 3-year roadmap: the years start three years from now.
  const thisYear = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric" }).format(new Date()));
  await expect(page.getByLabel("By")).toHaveValue(String(thisYear + 3));
  await expect(page.getByLabel("By").locator("option").first()).toHaveText(String(thisYear + 3));
  await page.getByLabel("Team", { exact: true }).fill("Sydney Kings");
  await page.getByLabel("Role in that team").fill("Starting centre");
  await page.getByLabel("Milestone 1 date").fill("2027-03-01");
  await page.getByLabel("Milestone 1", { exact: true }).fill("U16 state trials");
  await page.getByRole("button", { name: "Save roadmap" }).click();
  await expect(page.getByText("Pathways saved.")).toBeVisible();
  await expect(page.getByText("Sydney Kings")).toBeVisible();
  await expect(page.getByText("Starting centre")).toBeVisible();
  await expect(page.getByText("U16 state trials")).toBeVisible();

  // Everything on the free profile is set up, so the getting-started guide is gone.
  await expect(page.getByText("Set up the plan in this order")).toHaveCount(0);

  // Action Steps aren't part of the free profile.
  await page.goto("/athlete/goals");
  await expect(page.getByRole("heading", { name: "Action Steps isn't part of your plan" })).toBeVisible();
});

test("coach sees review points and leaves feedback on a check-in", async ({ page }) => {
  await v3Login(page, "coach@goe.test");
  await expect(page).toHaveURL(/\/coach$/);
  await expect(page.getByText(V3_LABEL)).toBeVisible();
  await expect(page.getByText("GOEDEMO")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review points coming up" })).toBeVisible();
  await expect(page.getByText("End-of-block review · Return to play")).toBeVisible();
  await expect(page.getByText("Starting wing and lockdown defender, Australian U20 women's national team", { exact: false })).toBeVisible();

  await page.getByRole("link", { name: /^Mia Chen Week 3/ }).click();
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/]+\/check-ins$/);
  await expect(page.getByText("Forgot about the ankle for most of Thursday's session.", { exact: false })).toBeVisible();
  await page.getByLabel("Leave feedback").first().fill("That's the sign we wanted. Full scrimmage next week.");
  await page.getByRole("button", { name: "Send feedback" }).first().click();
  await expect(page.getByText("Feedback sent.")).toBeVisible();

  // The coach sees the athlete's dashboard in the same order, and can't submit check-ins.
  const tabs = page.getByRole("navigation", { name: "Athlete sections" }).getByRole("link");
  await expect(tabs).toHaveText(["Identity", "Development", "Pathways", "Contacts", "Check-ins"]);
  await tabs.filter({ hasText: "Identity" }).click();
  await expect(page.locator("main h2")).toHaveText(["Identity", "Player Development", "Pathways", "Contact Register"]);
  await expect(page.getByRole("link", { name: /Check in for week/ })).toHaveCount(0);
});

test("each role stays in its own area", async ({ page }) => {
  await v3Login(page, "jordan@goe.test");
  await page.goto("/coach");
  await expect(page).toHaveURL(/\/athlete$/);
  const response = await page.goto("/athlete/blocks/not-a-real-block");
  expect(response?.status()).toBe(404);
});
