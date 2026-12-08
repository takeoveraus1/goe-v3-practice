import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { login } from "./helpers";

/**
 * About me (basic details after sign-up) and the contacts list (paid plans).
 * Spreadsheets are drawn twice – a table for wider screens and cards for phones,
 * one of them hidden – so text checks look at the visible one.
 */

async function asCoach(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, "coach@goe.test");
  await run(page);
  await context.close();
}

const CSV = "Name,Role,Team,Email,Phone\nExample Coach,Head coach,Example Basketball Club,coach@example.com,0400 000 000\nSample Scout,Scout,Sample College,scout@example.org,0491 570 006\n";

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

  // Only kinds of file that can be shown on screen – with advice for the rest.
  await page.getByLabel("File").setInputFiles({ name: "page.html", mimeType: "text/html", buffer: Buffer.from("<script>alert(1)</script>") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("That kind of file can't be uploaded.", { exact: false })).toBeVisible();
  await page.getByLabel("File").setInputFiles({ name: "coaches.numbers", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("In Numbers, choose File → Export To → Excel", { exact: false })).toBeVisible();

  // Once uploaded, it opens straight away – shown on screen, searchable, with tappable emails and phone numbers.
  await page.getByLabel("File").setInputFiles({ name: "coaches.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page).toHaveURL(/\/athlete\/contacts\/[^/?]+\?saved=file-uploaded$/);
  await expect(page.getByText("Uploaded – here's what's in it.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "coaches.csv" })).toBeVisible();
  await expect(page.getByText(/Spreadsheet \(CSV\) · \d+ bytes · added/)).toBeVisible();
  await expect(page.getByText("2 rows")).toBeVisible();
  await expect(page.getByText("Example Basketball Club").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "coach@example.com" })).toHaveAttribute("href", "mailto:coach@example.com");
  await expect(page.getByRole("link", { name: "0400 000 000" })).toHaveAttribute("href", "tel:0400000000");
  await page.getByLabel("Search this list").fill("sample");
  await expect(page.getByText("Showing 1 of 2 rows")).toBeVisible();
  await expect(page.getByText("Example Basketball Club").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText("Sample College").filter({ visible: true })).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download coaches.csv" }).click()]);
  expect(download.suggestedFilename()).toBe("coaches.csv");
  expect(readFileSync((await download.path())!, "utf8")).toBe(CSV);
  const href = (await page.getByRole("link", { name: "Download coaches.csv" }).getAttribute("href"))!;
  const viewUrl = new URL(page.url()).pathname;

  await page.getByRole("link", { name: "All contacts files" }).click();
  await expect(page.getByText("Files (1)")).toBeVisible();
  await expect(page.getByRole("link", { name: "View coaches.csv" })).toHaveAttribute("href", viewUrl);

  // The consultant sees and downloads it, but doesn't upload or delete for a player who signed up themselves.
  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /Mia Chen/ }).last().click();
    await coach.getByRole("link", { name: "Contacts", exact: true }).click();
    await expect(coach.getByText(/added .* by Mia/)).toBeVisible();
    await coach.getByRole("link", { name: "View coaches.csv" }).click();
    await expect(coach.getByRole("heading", { level: 1, name: "coaches.csv" })).toBeVisible();
    await expect(coach.getByText("Example Basketball Club").filter({ visible: true })).toBeVisible();
    await coach.getByRole("link", { name: "All contacts files" }).click();
    await expect(coach.getByRole("button", { name: "Upload" })).toHaveCount(0);
    await expect(coach.getByRole("button", { name: "Delete coaches.csv" })).toHaveCount(0);
    const response = await coach.request.get(href);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-disposition"]).toContain("attachment");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  });

  // Nobody else can get it or see it.
  const other = await browser.newContext();
  expect((await other.request.get(href)).status()).toBe(404);
  const jordan = await other.newPage();
  await login(jordan, "jordan@goe.test");
  expect((await jordan.request.get(href)).status()).toBe(404);
  expect((await jordan.goto(viewUrl))?.status()).toBe(404);
  await other.close();

  // Deleting asks first.
  await page.getByRole("button", { name: "Delete coaches.csv" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("Nothing uploaded yet.")).toBeVisible();
  expect((await page.request.get(href)).status()).toBe(404);
});

test("Excel, Word, PDF and photo files show on screen too", async ({ page }) => {
  // Behave like an older phone or browser: take away the very newest built-ins, which
  // pdf.js's standard build relies on (players won't all have the latest browser).
  await page.addInitScript(() => {
    const strip = (target: object, names: string[]) => names.forEach((n) => delete (target as Record<string, unknown>)[n]);
    strip(Map.prototype, ["getOrInsert", "getOrInsertComputed"]);
    strip(WeakMap.prototype, ["getOrInsert", "getOrInsertComputed"]);
    strip(Math, ["sumPrecise"]);
    strip(Uint8Array.prototype, ["toHex", "toBase64", "setFromHex", "setFromBase64"]);
    strip(Uint8Array, ["fromHex", "fromBase64"]);
  });
  await login(page, "jordan@goe.test");
  const upload = async (name: string) => {
    await page.goto("/athlete/contacts");
    await page.getByLabel("File").setInputFiles(`tests/fixtures/${name}`);
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  };

  // Excel: every sheet, as a table.
  await upload("contacts.xlsx");
  await expect(page.getByRole("button", { name: "College coaches" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Example University").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "20 Nov 2026" })).toBeVisible();
  await page.getByRole("button", { name: "Trainers" }).click();
  await expect(page.getByText("Demo Trainer").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Example University").filter({ visible: true })).toHaveCount(0);

  // Word: headings, lists and tables as text.
  await upload("contacts.docx");
  await expect(page.getByRole("heading", { name: "My coach contacts" })).toBeVisible();
  await expect(page.getByText("Follow up with every coach by Friday")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Example Club U18" })).toBeVisible();
  await expect(page.getByRole("link", { name: "coach@example.com" })).toHaveAttribute("href", "mailto:coach@example.com");

  // PDF: every page drawn on the page.
  await upload("contacts.pdf");
  await expect(page.getByRole("img", { name: "contacts.pdf, page 1 of 2" })).toBeVisible();
  await expect(page.getByRole("img", { name: "contacts.pdf, page 2 of 2" })).toBeVisible();

  // A photo.
  await upload("contacts.png");
  const photo = page.getByRole("img", { name: "contacts.png" });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(40);

  // Tidy up.
  await page.goto("/athlete/contacts");
  for (const name of ["contacts.png", "contacts.pdf", "contacts.docx", "contacts.xlsx"]) {
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByRole("button", { name: `Delete ${name}` })).toHaveCount(0);
  }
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
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/]+\/contacts\/[^/?]+\?saved=file-uploaded$/);
  await expect(page.getByText("Uploaded – here's what's in it.")).toBeVisible();
  await expect(page.getByText(/added .* by you/)).toBeVisible();
  await expect(page.getByText("Example Basketball Club").filter({ visible: true })).toBeVisible();

  // Tidy up: removing the player removes their details and files too.
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.getByLabel(`I understand ${name} and everything in their plan will be deleted for good.`).check();
  await page.getByRole("button", { name: "Remove player" }).click();
  await expect(page.getByText("Player removed.")).toBeVisible();
});
