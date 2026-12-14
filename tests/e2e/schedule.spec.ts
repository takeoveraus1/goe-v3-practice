import { expect, test } from "@playwright/test";
import { login, openFromMenu } from "./helpers";

/** Weekly schedule, session logging and post-session reminders. */

const NOTES_PROMPT = "Don't be afraid to add more. It all goes into your end-of-block report.";

/** A date in Sydney (the e2e time zone), `offset` days from today. */
function sydneyDate(offset = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function mondayOf(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

test("Player Development has a table for each week of the block, and a session opens for feedback @mobile", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await openFromMenu(page, "Development");
  const dev = page.locator("#development");
  await expect(dev.getByRole("heading", { name: "Week by week" })).toBeVisible();
  // Jordan's block runs four weeks, Monday to Sunday. Only this week starts open.
  const weeks = dev.locator("details");
  await expect(weeks).toHaveCount(4);
  const open = dev.locator("details[open]");
  await expect(open).toHaveCount(1);
  await expect(open.getByText("This week", { exact: true })).toBeVisible();
  await expect(open.locator("summary").getByText(/^Week beginning \w{3}, \d{1,2} \w{3} – Week ending \w{3}, \d{1,2} \w{3}$/)).toBeVisible();
  // Everything planned this week, with what each session works on.
  const rows = open.locator("tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(open.getByText("Catch & shoot rhythm").first()).toBeVisible();
  // Another week opens with a tap.
  await weeks.first().locator("summary").click();
  await expect(weeks.first()).toHaveAttribute("open", "");
  // Tapping a session opens it, to leave feedback.
  const name = (await rows.first().getByRole("link").first().textContent())!;
  await rows.first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/athlete\/week\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Save|Update) log$/ })).toBeVisible();
});

test("a player adds a session, logs hours and a journal, then edits and deletes it @mobile", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await openFromMenu(page, "Development");
  await page.locator("details[open]").getByRole("link", { name: "Open the week planner" }).click();
  await expect(page).toHaveURL(/\/athlete\/week$/);
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  // Monday to Sunday, with the hours table for the current block.
  await expect(page.locator("main").getByRole("listitem")).toHaveCount(7);
  await expect(page.getByRole("heading", { name: "Hours on your focus areas" })).toBeVisible();

  // Add a workout for yesterday, so it's already finished and ready to log.
  const yesterday = sydneyDate(-1);
  await page.goto(`/athlete/week/new?date=${yesterday}`);
  await expect(page.getByRole("heading", { name: "Add a session" })).toBeVisible();
  await page.getByText("Workout", { exact: true }).click();
  await page.getByLabel("Starts").fill("06:00");
  await expect(page.getByLabel("Ends")).toHaveValue("07:00"); // keeps the one-hour length
  await page.getByLabel("Name", { exact: true }).fill("E2E shooting session");
  await page.getByText("Catch & shoot rhythm", { exact: true }).click();
  await page.getByRole("button", { name: "Add to my week" }).click();

  await expect(page).toHaveURL(new RegExp(`/athlete/week\\?week=${mondayOf(yesterday)}&saved=added`));
  await expect(page.getByText("Session added to the week.")).toBeVisible();
  const row = page.getByRole("link", { name: /E2E shooting session/ });
  await expect(row).toContainText("6:00–7:00 am · Workout · Catch & shoot rhythm");
  await expect(row).toContainText("Log it");

  // Log it: the one planned focus area is pre-filled with the session length.
  await row.click();
  await expect(page.getByRole("heading", { name: "E2E shooting session" })).toBeVisible();
  const hours = page.getByRole("spinbutton", { name: /Catch & shoot rhythm/ });
  await expect(hours).toHaveValue("1");
  await page.getByRole("button", { name: "15 minutes more on Catch & shoot rhythm" }).click();
  await expect(hours).toHaveValue("1.25");
  await page.getByLabel("How did it go?").fill("61 out of 100 in the 5-spot test.");
  await page.getByText("Good", { exact: true }).click();
  await page.getByText("High", { exact: true }).click();
  await page.getByLabel(NOTES_PROMPT).fill("Feet set before the catch every time.");
  await page.getByRole("button", { name: "Save log" }).click();

  await expect(page).toHaveURL(/saved=logged/);
  await expect(page.getByText("Logged – nice work.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: /E2E shooting session/ })).toContainText("Logged · 1.25 h");

  // The log is saved and can be updated.
  await page.getByRole("link", { name: /E2E shooting session/ }).click();
  await expect(page.getByLabel("How did it go?")).toHaveValue("61 out of 100 in the 5-spot test.");
  await expect(page.getByLabel(NOTES_PROMPT)).toHaveValue("Feet set before the catch every time.");
  await expect(page.getByRole("button", { name: "Update log" })).toBeVisible();

  // Edit, then delete.
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Name", { exact: true }).fill("E2E shooting – renamed");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Session updated.")).toBeVisible();
  await page.getByRole("link", { name: /E2E shooting – renamed/ }).click();
  await page.getByRole("link", { name: "Edit" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete session" }).click();
  await expect(page.getByText("Session deleted.")).toBeVisible();
  await expect(page.getByRole("link", { name: /E2E shooting/ })).toHaveCount(0);
});

test("the end time has to be after the start time", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await page.goto(`/athlete/week/new?date=${sydneyDate(1)}`);
  await page.getByLabel("Starts").fill("18:00");
  await page.getByLabel("Ends").fill("17:00");
  await page.getByRole("button", { name: "Add to my week" }).click();
  await expect(page.getByText("The end time has to be after the start time.")).toBeVisible();
});

test("an empty week can be filled by copying last week", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await page.goto(`/athlete/week?week=${mondayOf(sydneyDate(7))}`);
  await expect(page.getByText("Nothing planned for this week yet.")).toBeVisible();
  await page.getByRole("button", { name: /^Copy last week \(\d+ sessions\)$/ }).first().click();
  await expect(page.getByText("Last week's sessions are in.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: /vs Bulleen Boomers/ })).toBeVisible();
  await expect(page.getByText("Nothing planned for this week yet.")).toHaveCount(0);
});

test("every player is reminded by email and text – there's nothing to turn off", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await page.goto("/athlete/week");
  await page.getByRole("link", { name: /Reminders by email and text, 1 hour after each session/ }).click();
  await expect(page.getByRole("heading", { name: "Reminders" })).toBeVisible();
  await expect(page.getByText("1 hour after it ends", { exact: false })).toBeVisible();
  await expect(page.getByText("jordan@goe.test")).toBeVisible();
  await expect(page.getByLabel("Mobile number")).toHaveValue("+61 491 570 156");
  // No way to opt out or pick a channel.
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByText("Off", { exact: true })).toHaveCount(0);

  // The number can be corrected, but not removed.
  await page.getByLabel("Mobile number").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter your mobile number.")).toBeVisible();
  await page.getByLabel("Mobile number").fill("12345");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("That doesn't look like a mobile number.", { exact: false })).toBeVisible();
  await page.getByLabel("Mobile number").fill("0491 570 158");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Mobile number saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Mobile number")).toHaveValue("+61 491 570 158");
});

test("the reminder job needs its secret, and never emails demo accounts", async ({ request }) => {
  expect((await request.get("/api/cron/reminders")).status()).toBe(401);
  expect((await request.get("/api/cron/reminders", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);

  const response = await request.get("/api/cron/reminders", { headers: { Authorization: "Bearer e2e-cron-secret" } });
  expect(response.status()).toBe(200);
  const summary = await response.json();
  expect(summary.emailConfigured).toBe(false);
  expect(summary.smsConfigured).toBe(false);
  expect(summary.athletesChecked).toBeGreaterThan(0);
  expect(summary.sent).toBe(0);
  expect(summary.failed).toBe(0);

  // Running it again queues nothing new – each reminder goes out once.
  const again = await (await request.get("/api/cron/reminders?key=e2e-cron-secret")).json();
  expect(again.queued).toBe(0);
});

test("a coach sees a player's schedule and logs, read-only", async ({ page }) => {
  await login(page, "coach@goe.test");
  await page.getByRole("link", { name: /^Mia Chen/ }).first().click();
  await page.getByRole("navigation", { name: "Athlete sections" }).getByRole("link", { name: "Development" }).click();
  await page.locator("details[open]").getByRole("link", { name: "Open the week planner" }).click();
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/]+\/week$/);
  await expect(page.getByRole("link", { name: "Add session" })).toHaveCount(0);

  // Last week is fully logged (bar the physio session that didn't happen).
  await page.getByRole("link", { name: "Previous week" }).click();
  await expect(page.getByRole("link", { name: /Physio program/ }).filter({ hasText: "Didn't happen" })).toBeVisible();
  await page.getByRole("link", { name: /Team practice/ }).first().click();
  await expect(page.getByRole("heading", { name: "Session log" })).toBeVisible();
  await expect(page.getByText("Slid hard in the shell drill without thinking about the ankle.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Save log|Update log/ })).toHaveCount(0);
});
