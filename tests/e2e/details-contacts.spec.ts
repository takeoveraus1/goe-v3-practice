import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { login } from "./helpers";

/** About me (basic details after sign-up) and the contacts list (paid plans). */

async function asCoach(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, "coach@goe.test");
  await run(page);
  await context.close();
}

const CSV = "Name,Role,Team\nExample Coach,Head coach,Example Basketball Club\n";

test("a player keeps their details in About me, and their consultant can see them", async ({ page, browser }) => {
  await login(page, "jordan@goe.test");
  await page.getByRole("link", { name: "Your account" }).first().click();
  await page.getByRole("link", { name: "About me" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "About me" })).toBeVisible();
  await expect(page.getByLabel("Instagram")).toHaveValue("@goedemo.jordan");
  await page.getByLabel("Height (cm)").fill("190");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/athlete\/about\?saved=details$/);
  await expect(page.getByText("Details saved.")).toBeVisible();
  await expect(page.getByLabel("Height (cm)")).toHaveValue("190");

  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /Jordan Ellis/ }).last().click();
    await coach.getByRole("link", { name: "About", exact: true }).click();
    await expect(coach.getByText("The player adds and updates these themselves.")).toBeVisible();
    await expect(coach.getByText("190 cm")).toBeVisible();
    await expect(coach.getByText("PG / SG")).toBeVisible();
    await expect(coach.getByText(/· age 1[78]/)).toBeVisible();
    await expect(coach.getByRole("link", { name: "@goedemo.jordan" })).toHaveAttribute("href", "https://www.instagram.com/goedemo.jordan/");
    await expect(coach.getByText("Sam Ellis")).toBeVisible();
    // A player's own details are theirs to change.
    await expect(coach.getByRole("button", { name: "Save" })).toHaveCount(0);
  });
});

test("players on a paid plan upload their contacts list, and their consultant can download it @mobile", async ({ page, browser }) => {
  await login(page, "mia@goe.test");
  await page.getByRole("link", { name: "Contacts" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "My contacts" })).toBeVisible();
  await expect(page.getByText("Nothing uploaded yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download our template" })).toHaveAttribute("href", "/templates/goe-contacts-template.csv");

  // Only spreadsheets, documents and photos.
  await page.getByLabel("File").setInputFiles({ name: "page.html", mimeType: "text/html", buffer: Buffer.from("<script>alert(1)</script>") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("That kind of file can't be uploaded.", { exact: false })).toBeVisible();

  await page.getByLabel("File").setInputFiles({ name: "coaches.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("Uploaded coaches.csv.")).toBeVisible();
  await expect(page.getByText("Files (1)")).toBeVisible();
  await expect(page.getByText(/Spreadsheet \(CSV\) · \d+ bytes · added/)).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download coaches.csv" }).click()]);
  expect(download.suggestedFilename()).toBe("coaches.csv");
  expect(readFileSync((await download.path())!, "utf8")).toBe(CSV);
  const href = (await page.getByRole("link", { name: "Download coaches.csv" }).getAttribute("href"))!;

  // The consultant sees and downloads it, but doesn't upload or delete for a player who signed up themselves.
  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /Mia Chen/ }).last().click();
    await coach.getByRole("link", { name: "Contacts", exact: true }).click();
    await expect(coach.getByText("coaches.csv")).toBeVisible();
    await expect(coach.getByText(/added .* by Mia/)).toBeVisible();
    await expect(coach.getByRole("button", { name: "Upload" })).toHaveCount(0);
    await expect(coach.getByRole("button", { name: "Delete coaches.csv" })).toHaveCount(0);
    const response = await coach.request.get(href);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-disposition"]).toContain("attachment");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  });

  // Nobody else can get it.
  const other = await browser.newContext();
  expect((await other.request.get(href)).status()).toBe(404);
  const jordan = await other.newPage();
  await login(jordan, "jordan@goe.test");
  expect((await jordan.request.get(href)).status()).toBe(404);
  await other.close();

  // Deleting asks first.
  await page.getByRole("button", { name: "Delete coaches.csv" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("Nothing uploaded yet.")).toBeVisible();
  expect((await page.request.get(href)).status()).toBe(404);
});

test("the contacts list isn't on the free profile", async ({ page }) => {
  await login(page, "tom@goe.test");
  await expect(page.getByRole("link", { name: "Contacts" })).toHaveCount(0);
  await page.goto("/athlete/contacts");
  await expect(page.getByRole("heading", { name: "Your contacts list isn't part of your plan" })).toBeVisible();
});

test("a consultant fills in the details and contacts for a player they manage", async ({ page }) => {
  const name = `Drew Managed ${Date.now() % 100000}`;
  await login(page, "coach@goe.test");
  await page.getByLabel("Player's name").fill(name);
  await page.getByRole("button", { name: "Add player" }).click();
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/?]+\?saved=player-added$/);

  await page.getByRole("link", { name: "About", exact: true }).click();
  await page.getByLabel("Date of birth").fill("2010-01-15");
  await page.getByLabel("Where they're based").fill("Penrith, NSW");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Details saved.")).toBeVisible();
  await expect(page.getByLabel("Where they're based")).toHaveValue("Penrith, NSW");

  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await page.getByLabel("File").setInputFiles({ name: "drew-coaches.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("Uploaded drew-coaches.csv.")).toBeVisible();
  await expect(page.getByText(/added .* by you/)).toBeVisible();

  // Tidy up: removing the player removes their details and files too.
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByLabel(`I understand ${name} and everything in their plan will be deleted for good.`).check();
  await page.getByRole("button", { name: "Remove player" }).click();
  await expect(page.getByText("Player removed.")).toBeVisible();
});
