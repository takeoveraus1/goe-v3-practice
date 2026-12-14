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

/** A tiny red PNG: the browser turns it into a small square JPEG before it's sent. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

const CSV = "Name,Role,Team,Email,Phone\nExample Coach,Head coach,Example Basketball Club,coach@example.com,0400 000 000\nSample Scout,Scout,Sample College,scout@example.org,0491 570 006\n";

test("a player keeps their details and photo in About me, and they show on the profile card for them and their consultant", async ({ page, browser }) => {
  await login(page, "jordan@goe.test");
  await page.getByRole("link", { name: "Your account" }).first().click();
  await page.getByRole("link", { name: "About me" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "About me" })).toBeVisible();
  await expect(page.getByLabel("Instagram")).toHaveValue("@goedemo.jordan");
  await page.getByLabel("Height (cm)").fill("190");
  // Weight is optional.
  await expect(page.getByLabel("Weight (kg) (optional)")).toHaveValue("84");
  await page.getByLabel("Weight (kg) (optional)").fill("85");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/athlete\/about\?saved=details$/);
  await expect(page.getByText("Details saved.")).toBeVisible();
  await expect(page.getByLabel("Height (cm)")).toHaveValue("190");

  // A profile photo (optional): only a picture will do, and it's shrunk before it's sent.
  await page.getByLabel("Add a photo").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture") });
  await expect(page.getByText("Choose a picture – a JPEG or PNG.")).toBeVisible();
  await page.getByLabel("Add a photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("Photo saved.")).toBeVisible();
  const photo = page.getByRole("img", { name: "Profile photo of Jordan Ellis" });
  await expect(photo).toBeVisible();
  const photoSrc = (await photo.getAttribute("src"))!;
  expect((await page.request.get(photoSrc)).headers()["content-type"]).toBe("image/jpeg");

  // The Player Profile card at the top of the dashboard.
  await page.goto("/athlete");
  const card = page.locator("#identity");
  await expect(card.getByRole("img", { name: "Profile photo of Jordan Ellis" })).toBeVisible();
  for (const text of ["190 cm", "85 kg", "PG / SG", "Right"]) await expect(card.getByText(text, { exact: true })).toBeVisible();
  await expect(card.getByText("Sam Ellis", { exact: false })).toBeVisible();
  await card.getByRole("link", { name: "Edit details" }).click();
  await expect(page).toHaveURL(/\/athlete\/about$/);

  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /Jordan Ellis/ }).last().click();
    const coachCard = coach.locator("#identity");
    await expect(coachCard.getByRole("img", { name: "Profile photo of Jordan Ellis" })).toBeVisible();
    for (const text of ["190 cm", "85 kg", "PG / SG"]) await expect(coachCard.getByText(text, { exact: true })).toBeVisible();
    await expect(coachCard.getByText(/^Age 1[78]$/)).toBeVisible();
    await expect(coachCard.getByRole("link", { name: "Instagram @goedemo.jordan" })).toHaveAttribute("href", "https://www.instagram.com/goedemo.jordan/");
    await expect(coachCard.getByText("Sam Ellis", { exact: false })).toBeVisible();
    // A player's own details are theirs to change.
    await expect(coachCard.getByRole("link", { name: "Edit details" })).toHaveCount(0);
    await coach.goto(coach.url().replace(/[?#].*$/, "") + "/about");
    await expect(coach.getByText("The player adds and updates these themselves.")).toBeVisible();
    await expect(coach.getByRole("button", { name: "Save" })).toHaveCount(0);
    await expect(coach.getByLabel("Add a photo")).toHaveCount(0);
  });

  // Nobody else can get the photo.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await login(otherPage, "mia@goe.test");
  expect((await otherPage.request.get(photoSrc)).status()).toBe(404);
  await other.close();
});

test("a player turns an uploaded spreadsheet into a contacts list they can edit and add to @mobile", async ({ page, browser }) => {
  await login(page, "mia@goe.test");
  await page.getByRole("link", { name: "Contacts" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/athlete\/contacts$/);
  await expect(page.getByRole("heading", { level: 1, name: "Contact Register" })).toBeVisible();
  await expect(page.getByText("Start the contacts list")).toBeVisible();
  await page.getByRole("link", { name: "Import from a file" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Import from a file" })).toBeVisible();
  await expect(page.getByText("Nothing uploaded yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download our template" })).toHaveAttribute("href", "/templates/goe-contacts-template.csv");

  // Only kinds of file that can be shown on screen – with advice for the rest.
  await page.getByLabel("File").setInputFiles({ name: "page.html", mimeType: "text/html", buffer: Buffer.from("<script>alert(1)</script>") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("That kind of file can't be uploaded.", { exact: false })).toBeVisible();
  await page.getByLabel("File").setInputFiles({ name: "coaches.numbers", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("In Numbers, choose File → Export To → Excel", { exact: false })).toBeVisible();

  // A spreadsheet goes straight to adding its rows – each column already placed.
  await page.getByLabel("File").setInputFiles({ name: "coaches.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page).toHaveURL(/\/athlete\/contacts\/files\/[^/]+\/import\?saved=file-ready$/);
  await expect(page.getByRole("heading", { level: 1, name: "Add contacts from coaches.csv" })).toBeVisible();
  await expect(page.getByLabel("Where “Name” goes")).toHaveValue("name");
  await expect(page.getByLabel("Where “Team” goes")).toHaveValue("organization");
  await expect(page.getByLabel("Where “Phone” goes")).toHaveValue("phone");
  const preview = page.getByRole("list", { name: "Preview" });
  await expect(preview.getByText("Head coach · Example Basketball Club")).toBeVisible();
  // Changing where a column goes shows straight away in the preview.
  await page.getByLabel("Where “Role” goes").selectOption("notes");
  await expect(preview.getByText("Role: Head coach")).toBeVisible();
  await page.getByLabel("Where “Role” goes").selectOption("role");
  await page.getByRole("button", { name: "Add to my contacts" }).click();

  await expect(page).toHaveURL(/\/athlete\/contacts\?imported=2$/);
  await expect(page.getByText("Added 2 contacts to the list.", { exact: false })).toBeVisible();
  await expect(page.getByText("2 contacts", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "coach@example.com" })).toHaveAttribute("href", "mailto:coach@example.com");
  await expect(page.getByRole("link", { name: "0400 000 000" })).toHaveAttribute("href", "tel:0400000000");
  await page.getByLabel("Search contacts").fill("sample");
  await expect(page.getByText("Showing 1 of 2 contacts")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Example Coach/ })).toHaveCount(0);
  await page.getByLabel("Search contacts").fill("");

  // Edit one.
  await page.getByRole("link", { name: /^Example Coach/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Example Coach" })).toBeVisible();
  await expect(page.getByText(/Added .* from coaches\.csv/)).toBeVisible();
  await expect(page.getByLabel("Team / school / program")).toHaveValue("Example Basketball Club");
  await page.getByLabel("Level").fill("U18 state league");
  await page.getByLabel("Next step").fill("Send highlights by Friday");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/athlete\/contacts\?saved=contact-saved$/);
  await expect(page.getByText("Contact saved.")).toBeVisible();
  await expect(page.getByText("Send highlights by Friday").filter({ visible: true })).toBeVisible();

  // Add one by hand – the same email twice is caught.
  await page.getByRole("link", { name: "Add a contact" }).first().click();
  await page.getByLabel("Name").fill("New Recruiter");
  await page.getByLabel("Email").fill("COACH@example.com");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Example Coach already has this email in the list.").first()).toBeVisible();
  await page.getByLabel("Email").fill("recruiter@example.com");
  await page.getByLabel("Role").fill("Recruiter");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Contact added.")).toBeVisible();
  await expect(page.getByText("3 contacts", { exact: true })).toBeVisible();

  // The whole list downloads as an Excel file.
  const [excel] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download as Excel" }).click()]);
  expect(excel.suggestedFilename()).toBe("Mia Chen contacts.xlsx");
  const miaExport = (await page.getByRole("link", { name: "Download as Excel" }).getAttribute("href"))!;

  // Adding the same file again finds nobody new.
  await page.getByRole("link", { name: "Uploaded files (1)" }).click();
  await expect(page.getByText(/· 2 contacts in the list/)).toBeVisible();
  await page.getByRole("link", { name: "View coaches.csv" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "coaches.csv" })).toBeVisible();
  const viewUrl = new URL(page.url()).pathname;
  await expect(page.getByText("2 contacts in the list came from this file.")).toBeVisible();
  await expect(page.getByText("Example Basketball Club").filter({ visible: true })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download coaches.csv" }).click()]);
  expect(readFileSync((await download.path())!, "utf8")).toBe(CSV);
  const href = (await page.getByRole("link", { name: "Download coaches.csv" }).getAttribute("href"))!;
  await page.getByRole("link", { name: "Add more from it" }).click();
  await page.getByRole("button", { name: "Add to my contacts" }).click();
  await expect(page.getByText("Everyone in this sheet is already in the list")).toBeVisible();

  // The consultant sees the list and the file, but doesn't change a list the player keeps themselves.
  const contactUrl = await (async () => {
    await page.goto("/athlete/contacts");
    await page.getByRole("link", { name: /^New Recruiter/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "New Recruiter" })).toBeVisible();
    return new URL(page.url()).pathname;
  })();
  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /Mia Chen/ }).last().click();
    await coach.getByRole("link", { name: "Contacts", exact: true }).click();
    await expect(coach.getByText("3 contacts", { exact: true })).toBeVisible();
    await expect(coach.getByRole("link", { name: "Add a contact" })).toHaveCount(0);
    await expect(coach.getByRole("link", { name: "Import from a file" })).toHaveCount(0);
    await coach.getByRole("link", { name: /^Example Coach/ }).click();
    await expect(coach.getByRole("heading", { level: 1, name: "Example Coach" })).toBeVisible();
    await expect(coach.getByText("Send highlights by Friday")).toBeVisible();
    await expect(coach.getByRole("button", { name: "Save" })).toHaveCount(0);
    await expect(coach.getByRole("button", { name: "Delete contact" })).toHaveCount(0);
    await coach.getByRole("link", { name: "All contacts" }).click();
    expect((await coach.request.get("/api/contacts/not-one-of-their-players")).status()).toBe(404);
    const exportHref = (await coach.getByRole("link", { name: "Download as Excel" }).getAttribute("href"))!;
    const response = await coach.request.get(exportHref);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("spreadsheetml");
    await coach.getByRole("link", { name: "Uploaded files (1)" }).click();
    await coach.getByRole("link", { name: "View coaches.csv" }).click();
    await expect(coach.getByText("2 contacts in the list came from this file.")).toBeVisible();
    await expect(coach.getByRole("link", { name: "Add more from it" })).toHaveCount(0);
    expect((await coach.request.get(href)).status()).toBe(200);
  });

  // Nobody else can get at any of it.
  const other = await browser.newContext();
  const jordan = await other.newPage();
  await login(jordan, "jordan@goe.test");
  expect((await jordan.request.get(miaExport)).status()).toBe(404);
  expect((await jordan.request.get(href)).status()).toBe(404);
  expect((await jordan.goto(contactUrl))?.status()).toBe(404);
  expect((await jordan.goto(viewUrl))?.status()).toBe(404);
  await other.close();

  // Deleting a contact asks first.
  await page.goto(contactUrl);
  await page.getByRole("button", { name: "Delete contact" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("Contact deleted.")).toBeVisible();
  await expect(page.getByText("2 contacts", { exact: true })).toBeVisible();

  // An import can be taken back out in one go.
  await page.goto(viewUrl);
  await page.getByRole("button", { name: "Take the 2 contacts from this file out of the list" }).click();
  await page.getByRole("button", { name: "Yes, take them out" }).click();
  await expect(page.getByText("Done – the contacts from this file are out of the list.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add to my contacts" })).toBeVisible();

  // Deleting the file asks first.
  await page.getByRole("link", { name: "Uploaded files" }).click();
  await page.getByRole("button", { name: "Delete coaches.csv" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("Nothing uploaded yet.")).toBeVisible();
  expect((await page.request.get(href)).status()).toBe(404);
  await page.goto("/athlete/contacts");
  await expect(page.getByText("Start the contacts list")).toBeVisible();
});

test("a player's list is there to look after: search, sort, and see it on screen", async ({ page, browser }) => {
  await login(page, "jordan@goe.test");
  await page.goto("/athlete/contacts");
  await expect(page.getByText("6 contacts", { exact: true })).toBeVisible();
  // A–Z to start with; most recent contact first when asked.
  const names = page.locator("tbody tr td:first-child a");
  await expect(names.first()).toHaveText("Casey Fictional");
  await page.getByLabel("Sort by").selectOption("lastContact");
  await expect(names.first()).toHaveText("Taylor Placeholder");
  await page.getByLabel("Search contacts").fill("NCAA");
  await expect(page.getByText("Showing 2 of 6 contacts")).toBeVisible();
  await page.getByLabel("Search contacts").fill("");

  // A last contact can't be in the future.
  await page.getByRole("link", { name: "Morgan Demo" }).click();
  await page.getByLabel("Last contact").fill("2099-01-01");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("That's in the future", { exact: false })).toBeVisible();

  await asCoach(browser, async (coach) => {
    await coach.getByRole("link", { name: /Jordan Ellis/ }).last().click();
    await coach.getByRole("link", { name: "Contacts", exact: true }).click();
    await expect(coach.getByText("They keep it themselves – you can see it and download it.", { exact: false })).toBeVisible();
    await expect(coach.getByText("6 contacts", { exact: true })).toBeVisible();
    await coach.getByRole("link", { name: "Recruiting office" }).click();
    await expect(coach.getByRole("heading", { level: 1, name: "Recruiting office" })).toBeVisible();
    await expect(coach.getByText("General inbox – send a short intro and a highlights link.")).toBeVisible();
    await expect(coach.getByRole("link", { name: "recruiting@example.org" })).toHaveAttribute("href", "mailto:recruiting@example.org");
  });
});

test("Excel and Word tables become contacts; PDFs and photos are shown on screen", async ({ page }) => {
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
  await login(page, "mia@goe.test");
  const upload = async (name: string, heading: string) => {
    await page.goto("/athlete/contacts/import");
    await page.getByLabel("File").setInputFiles(`tests/fixtures/${name}`);
    await page.getByRole("button", { name: "Upload" }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  };

  // Excel: one sheet at a time, dates read as dates.
  await upload("contacts.xlsx", "Add contacts from contacts.xlsx");
  await expect(page.getByRole("button", { name: /College coaches/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Where “Last contact” goes")).toHaveValue("lastContact");
  await page.getByRole("button", { name: "Add to my contacts" }).click();
  await expect(page.getByText("Added 2 contacts to the list.", { exact: false })).toBeVisible();
  await expect(page.getByText("20 Nov 2026").filter({ visible: true })).toBeVisible();
  // Then the other sheet, from the file.
  await page.getByRole("link", { name: "Uploaded files (1)" }).click();
  await page.getByRole("link", { name: "View contacts.xlsx" }).click();
  await expect(page.getByRole("button", { name: "College coaches" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("cell", { name: "20 Nov 2026" })).toBeVisible();
  await page.getByRole("link", { name: "Add more from it" }).click();
  // The file page has the same sheet buttons, so wait for the import page first.
  await expect(page.getByRole("heading", { level: 1, name: "Add contacts from contacts.xlsx" })).toBeVisible();
  await page.getByRole("button", { name: /Trainers/ }).click();
  await expect(page.getByRole("button", { name: /Trainers/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Where “Focus” goes")).toHaveValue("notes");
  await page.getByRole("button", { name: "Add to my contacts" }).click();
  await expect(page.getByText("Added 1 contact to the list.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: /^Demo Trainer/ }).click();
  await expect(page.getByLabel("Notes")).toHaveValue("Focus: Shooting");

  // Word: a table in it becomes contacts – someone already on the list is left out.
  await upload("contacts.docx", "Add contacts from contacts.docx");
  await expect(page.getByLabel("Where “Team” goes")).toHaveValue("organization");
  await page.getByRole("button", { name: "Add to my contacts" }).click();
  await expect(page.getByText("Everyone in this sheet is already in the list")).toBeVisible();
  await page.getByRole("link", { name: "See the file" }).click();
  await expect(page.getByRole("heading", { name: "My coach contacts" })).toBeVisible();
  await expect(page.getByText("Follow up with every coach by Friday")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Example Club U18" })).toBeVisible();

  // PDF: every page drawn on the page – and how to get those people into the list.
  await upload("contacts.pdf", "contacts.pdf");
  await expect(page.getByText("Contacts can't be read out of this file automatically.", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "contacts.pdf, page 1 of 2" })).toBeVisible();
  await expect(page.getByRole("img", { name: "contacts.pdf, page 2 of 2" })).toBeVisible();

  // A photo.
  await upload("contacts.png", "contacts.png");
  const photo = page.getByRole("img", { name: "contacts.png" });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(40);

  // Tidy up: the contacts first, then the files.
  await page.goto("/athlete/contacts/import");
  await page.getByRole("link", { name: "View contacts.xlsx" }).click();
  await page.getByRole("button", { name: /out of the list/ }).click();
  await page.getByRole("button", { name: "Yes, take them out" }).click();
  await expect(page.getByText("Done – the contacts from this file are out of the list.", { exact: false })).toBeVisible();
  await page.goto("/athlete/contacts/import");
  for (const name of ["contacts.png", "contacts.pdf", "contacts.docx", "contacts.xlsx"]) {
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    // Wait for the file itself to go (the Delete button hides as soon as it asks "Yes, delete").
    await expect(page.getByRole("link", { name: `View ${name}` })).toHaveCount(0);
  }
  await expect(page.getByText("Nothing uploaded yet.")).toBeVisible();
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

  // Nothing in About me yet: the profile card asks for it.
  await expect(page.locator("#identity").getByText(/hasn't added their details yet/)).toBeVisible();
  await page.locator("#identity").getByRole("link", { name: "Edit details" }).click();
  // The consultant adds (and can remove) their photo.
  await page.getByLabel("Add a photo").setInputFiles({ name: "drew.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("img", { name: `Profile photo of ${name}` }).first()).toBeVisible();
  await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.getByText("Photo removed.")).toBeVisible();
  await expect(page.getByLabel("Add a photo")).toBeAttached();
  await page.getByLabel("Date of birth").fill("2010-01-15");
  await page.getByLabel("Where they're based").fill("Penrith, NSW");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Details saved.")).toBeVisible();
  await expect(page.getByLabel("Where they're based")).toHaveValue("Penrith, NSW");

  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await page.getByRole("link", { name: "Import from a file" }).first().click();
  await page.getByLabel("File").setInputFiles({ name: "drew-coaches.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page).toHaveURL(/\/coach\/athletes\/[^/]+\/contacts\/files\/[^/]+\/import\?saved=file-ready$/);
  await page.getByRole("button", { name: "Add to their contacts" }).click();
  await expect(page.getByText("Added 2 contacts to the list.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Add a contact" }).first().click();
  await expect(page.getByLabel("How they know them")).toBeVisible();
  await page.getByLabel("Name").fill("Their Trainer");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Contact added.")).toBeVisible();
  await page.getByRole("link", { name: /^Sample Scout/ }).click();
  await page.getByLabel("Phone").fill("+61 491 570 006");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Contact saved.")).toBeVisible();
  await expect(page.getByText("3 contacts", { exact: true })).toBeVisible();

  // Tidy up: removing the player removes their details, contacts and files too.
  await page.getByRole("navigation", { name: "Athlete sections" }).getByRole("link", { name: "Dashboard" }).click();
  await page.getByLabel(`I understand ${name} and everything in their plan will be deleted for good.`).check();
  await page.getByRole("button", { name: "Remove player" }).click();
  await expect(page.getByText("Player removed.")).toBeVisible();
});
