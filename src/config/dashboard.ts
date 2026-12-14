/**
 * The player's pages, in menu order. Each is its own page, reached from the
 * menu (bottom bar on mobile, sidebar on desktop). A consultant's tabs for a
 * player are built from this same list, so the two always match.
 *
 * `path` comes after the plan's base path (/athlete, or /coach/athletes/[id]).
 * `matches` are other pages that belong to it, so its menu item stays lit there.
 */
export const PLAYER_PAGES = [
  { id: "dashboard", path: "", navLabel: "Dashboard", matches: ["/about", "/profile"] },
  { id: "development", path: "/development", navLabel: "Development", matches: ["/blocks", "/week", "/reminders"] },
  { id: "pathways", path: "/pathways", navLabel: "Pathways", matches: ["/roadmap", "/goals"] },
  { id: "contacts", path: "/contacts", navLabel: "Contacts", matches: [] },
] as const;

export type PlayerPageId = (typeof PLAYER_PAGES)[number]["id"];

/** The heading of each part of the plan. */
export const SECTION_TITLE = {
  identity: "Identity",
  development: "Player Development",
  pathways: "Pathways",
  contacts: "Contact Register",
} as const;

/** "/athlete/development": a player page's address, under a base path. */
export function playerPagePath(base: string, id: PlayerPageId): string {
  return `${base}${PLAYER_PAGES.find((p) => p.id === id)!.path}`;
}
