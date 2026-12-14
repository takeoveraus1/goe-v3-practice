import { expect, test } from "@playwright/test";
import { login, openFromMenu } from "./helpers";

/** End-of-block report: focus areas + hours, pathways + progress, reflections + journal, and the PDF. */

test("a player opens their end-of-block report and downloads it as a PDF @mobile", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(page).toHaveURL(/\/athlete\/blocks\/[^/]+\/report$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pre-season: run the team" })).toBeVisible();
  await expect(page.getByText("This is the report so far.", { exact: false })).toBeVisible();

  // 1. Focus areas: weekly trend, hours, overall direction.
  await expect(page.getByRole("heading", { name: "Focus areas: trends and hours" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Ball security under pressure" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Ball security under pressure, week 2: Trending up" })).toBeVisible();
  await expect(page.getByText("hours logged")).toBeVisible();

  // 2. Pathways: the 3-year aim, the road there, and action-step progress.
  await expect(page.getByRole("heading", { name: "Pathways and progress" })).toBeVisible();
  const road = page.getByRole("list", { name: "Roadmap, in order" });
  await expect(road.getByRole("listitem")).toHaveCount(4);
  await expect(road.getByRole("listitem").nth(1)).toContainText("NBL1 East – round 1");
  await expect(road.getByRole("listitem").nth(1)).toContainText("Most pressing");
  await expect(page.getByRole("heading", { name: "Earn a starting spot in the NBL1 East rotation by round 1" })).toBeVisible();
  await expect(page.getByText(/\d+ of \d+ steps done/).first()).toBeVisible();

  // 3. Reflections: weekly check-in journals, coach feedback and session notes.
  await expect(page.getByRole("heading", { name: "Reflections and journal" })).toBeVisible();
  await expect(page.getByText("Best week of the block.", { exact: false })).toBeVisible();
  await expect(page.getByText("say it before the screener gets there", { exact: false })).toBeVisible();
  await expect(page.getByText("58/100. Best score this block.").first()).toBeVisible();

  // The PDF.
  const href = await page.getByRole("link", { name: "Download PDF" }).getAttribute("href");
  expect(href).toMatch(/^\/api\/reports\/[^/]+$/);
  const pdf = await page.request.get(href!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect(pdf.headers()["content-disposition"]).toContain("GOE block report - Jordan Ellis - Pre-season run the team.pdf");
  expect((await pdf.body()).subarray(0, 5).toString("latin1")).toBe("%PDF-");
});

test("only the player and their coach can see a report", async ({ page, browser }) => {
  await login(page, "jordan@goe.test");
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(page).toHaveURL(/\/report$/);
  const reportPath = new URL(page.url()).pathname;
  const pdfHref = (await page.getByRole("link", { name: "Download PDF" }).getAttribute("href"))!;
  const blockId = reportPath.split("/")[3];

  // Another player gets nothing.
  const mia = await browser.newContext();
  const miaPage = await mia.newPage();
  await login(miaPage, "mia@goe.test");
  expect((await miaPage.request.get(pdfHref)).status()).toBe(404);
  expect((await miaPage.goto(reportPath))?.status()).toBe(404);
  await expect(miaPage.getByText("Pre-season: run the team")).toHaveCount(0);
  await mia.close();

  // Nobody logged in gets nothing.
  const anon = await browser.newContext();
  expect((await anon.request.get(`${test.info().project.use.baseURL}${pdfHref}`)).status()).toBe(404);
  await anon.close();

  // The coach can open it from the athlete's Development page.
  const coach = await browser.newContext();
  const coachPage = await coach.newPage();
  await login(coachPage, "coach@goe.test");
  await coachPage.getByRole("link", { name: /^Jordan Ellis/ }).first().click();
  await coachPage.getByRole("navigation", { name: "Athlete sections" }).getByRole("link", { name: "Development" }).click();
  await coachPage.getByRole("link", { name: "End-of-block report (so far)" }).click();
  await expect(coachPage).toHaveURL(new RegExp(`/coach/athletes/[^/]+/blocks/${blockId}/report$`));
  await expect(coachPage.getByRole("heading", { name: "Reflections and journal" })).toBeVisible();
  expect((await coachPage.request.get(pdfHref)).status()).toBe(200);
  await coach.close();
});

test("finished blocks have a report too, and the week links to the report", async ({ page }) => {
  await login(page, "jordan@goe.test");
  await openFromMenu(page, "Development");
  await page.getByRole("link", { name: "End-of-block report: Off-season base" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Off-season base" })).toBeVisible();
  await expect(page.getByText("Block finished", { exact: false })).toBeVisible();
  await expect(page.getByText("Getting back into it.")).toBeVisible();

  await page.goto("/athlete/week");
  await page.getByRole("link", { name: "Full end-of-block report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pre-season: run the team" })).toBeVisible();
});
