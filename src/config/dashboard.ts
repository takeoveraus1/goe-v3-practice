/**
 * The dashboard's main sections, top to bottom. The menu (bottom bar on
 * mobile, sidebar on desktop) and a consultant's tabs for a player are built
 * from this same list, so the two always match one to one.
 */
export const DASHBOARD_SECTIONS = [
  { id: "identity", title: "Identity", navLabel: "Identity" },
  { id: "development", title: "Player Development", navLabel: "Development" },
  { id: "pathways", title: "Pathways", navLabel: "Pathways" },
  { id: "contacts", title: "Contact Register", navLabel: "Contacts" },
] as const;

export type DashboardSectionId = (typeof DASHBOARD_SECTIONS)[number]["id"];

export const SECTION_TITLE = Object.fromEntries(DASHBOARD_SECTIONS.map((s) => [s.id, s.title])) as Record<DashboardSectionId, string>;

/** Pages that belong to each section (after the plan's base path), so the right menu item stays lit there. */
export const SECTION_PAGES: Record<DashboardSectionId, readonly string[]> = {
  identity: ["/about", "/profile"],
  development: ["/blocks", "/week", "/reminders"],
  pathways: ["/roadmap", "/goals"],
  contacts: ["/contacts"],
};
