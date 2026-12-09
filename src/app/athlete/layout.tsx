import { BadgeCheck, BookUser, CalendarDays, ClipboardList, NotebookPen } from "lucide-react";
import { eq } from "drizzle-orm";
import { reportTimeZone } from "@/app/actions/reminders";
import type { NavItem } from "@/components/shell/nav-link";
import { SaveTimeZone } from "@/components/time-zone-reporter";
import { V3Shell } from "@/components/v3/v3-shell";
import { hasFeature, type Tier } from "@/config/tiers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth/dal";
import { aboutMeIncomplete } from "@/lib/about-me-gate";
import { getAthleteTier } from "@/lib/tiers";

/** The player's menu: only what their plan includes, plus "My plan". */
function navFor(tier: Tier): NavItem[] {
  return [
    {
      href: "/athlete",
      label: "Dashboard",
      icon: <ClipboardList aria-hidden />,
      exact: true,
      alsoMatches: ["/athlete/profile", "/athlete/goals", "/athlete/roadmap", "/athlete/blocks", "/athlete/about"],
    },
    ...(hasFeature(tier, "schedule")
      ? [{ href: "/athlete/week", label: "This week", icon: <CalendarDays aria-hidden />, alsoMatches: ["/athlete/reminders"] }]
      : []),
    ...(hasFeature(tier, "check_ins") ? [{ href: "/athlete/check-ins", label: "Check-ins", icon: <NotebookPen aria-hidden /> }] : []),
    ...(hasFeature(tier, "contacts") ? [{ href: "/athlete/contacts", label: "Contacts", icon: <BookUser aria-hidden /> }] : []),
    { href: "/athlete/plan", label: "My plan", icon: <BadgeCheck aria-hidden /> },
  ];
}

export default async function V3AthleteLayout({ children }: LayoutProps<"/athlete">) {
  // Not requireAthlete: About me (which a new player has to fill in first) lives inside this layout too.
  const user = await requireUser("athlete");
  const [row, tier, incomplete] = await Promise.all([
    db.query.users.findFirst({ columns: { timeZone: true }, where: eq(users.id, user.id) }),
    getAthleteTier(user.id),
    aboutMeIncomplete(user.id),
  ]);
  return (
    // No menu until About me is filled in: there's nowhere else to go yet.
    <V3Shell user={user} nav={incomplete ? [] : navFor(tier)} homeHref="/athlete">
      <SaveTimeZone saved={row?.timeZone ?? null} save={reportTimeZone} />
      {children}
    </V3Shell>
  );
}
