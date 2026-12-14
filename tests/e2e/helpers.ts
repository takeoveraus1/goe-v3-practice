import { expect, type Page } from "@playwright/test";

export const PASSWORD = "password123";

export async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** A new player has to fill in About me before anything else. This fills in what an adult player needs. */
export async function fillAboutMe(page: Page) {
  await expect(page).toHaveURL(/\/athlete\/about/);
  await page.getByLabel("Date of birth").fill("2000-05-20");
  await page.getByLabel("Where you're based").fill("Parramatta, NSW");
  await page.getByLabel("Height (cm)").fill("188");
  await page.getByLabel("Dominant hand").selectOption("right");
  await page.getByText("Shooting guard").click();
  await page.getByLabel("Current club or team(s)").fill("Demo club");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/athlete\?saved=details$/);
}

/** Opens one of the player's pages from the menu: the sidebar, or the bottom bar on phones. */
export async function openFromMenu(page: Page, label: "Dashboard" | "Development" | "Pathways" | "Contacts" | "Check-ins") {
  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: label, exact: true }).click();
}
