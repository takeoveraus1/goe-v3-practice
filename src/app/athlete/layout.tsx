import { BookUser, NotebookPen, Route, TrendingUp, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { eq } from "drizzle-orm";
import { reportTimeZone } from "@/app/actions/reminders";
import type { NavItem } from "@/components/shell/nav-link";
import { SaveTimeZone } from "@/components/time-zone-reporter";
import { V3Shell } from "@/components/v3/v3-shell";
import { getPhotoUrl } from "@/lib/photo-data";
import { DASHBOARD_SECTIONS, SECTION_PAGES, type DashboardSectionId } from "@/config/dashboard";
import { hasFeature, type Tier } from "@/config/tiers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth/dal";
import { aboutMeIncomplete } from "@/lib/about-me-gate";
import { showsContactRegister } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

const SECTION_ICON: Record<DashboardSectionId, ReactNode> = {
  identity: <UserRound aria-hidden />,
  development: <TrendingUp aria-hidden />,
  pathways: <Route aria-hidden />,
  contacts: <BookUser aria-hidden />,
};

/**
 * The player's menu: one item per dashboard section (jumping to it), plus
 * Check-ins on plans that have them. Matches the dashboard one to one.
 */
function navFor(tier: Tier, contacts: boolean): NavItem[] {
  return [
    ...DASHBOARD_SECTIONS.filter((s) => s.id !== "contacts" || contacts).map((s) => ({
      href: `/athlete#${s.id}`,
      label: s.navLabel,
      icon: SECTION_ICON[s.id],
      alsoMatches: SECTION_PAGES[s.id].map((p) => `/athlete${p}`),
    })),
    ...(hasFeature(tier, "check_ins") ? [{ href: "/athlete/check-ins", label: "Check-ins", icon: <NotebookPen aria-hidden /> }] : []),
  ];
}

export default async function V3AthleteLayout({ children }: LayoutProps<"/athlete">) {
  // Not requireAthlete: About me (which a new player has to fill in first) lives inside this layout too.
  const user = await requireUser("athlete");
  const [row, tier, incomplete, photo] = await Promise.all([
    db.query.users.findFirst({ columns: { timeZone: true }, where: eq(users.id, user.id) }),
    getAthleteTier(user.id),
    aboutMeIncomplete(user.id),
    getPhotoUrl(user.id),
  ]);
  const contacts = await showsContactRegister(user.id, hasFeature(tier, "contacts"));
  return (
    // No menu until About me is filled in: there's nowhere else to go yet.
    <V3Shell user={user} nav={incomplete ? [] : navFor(tier, contacts)} homeHref="/athlete" planHref={incomplete ? undefined : "/athlete/plan"} photo={photo}>
      <SaveTimeZone saved={row?.timeZone ?? null} save={reportTimeZone} />
      {children}
    </V3Shell>
  );
}
