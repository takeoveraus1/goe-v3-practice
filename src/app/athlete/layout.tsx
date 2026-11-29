import { CalendarDays, ClipboardList, NotebookPen } from "lucide-react";
import { eq } from "drizzle-orm";
import { reportTimeZone } from "@/app/actions/reminders";
import type { NavItem } from "@/components/shell/nav-link";
import { SaveTimeZone } from "@/components/time-zone-reporter";
import { V3Shell } from "@/components/v3/v3-shell";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAthlete } from "@/lib/auth/dal";

const NAV: NavItem[] = [
  { href: "/athlete/week", label: "This week", icon: <CalendarDays aria-hidden />, alsoMatches: ["/athlete/reminders"] },
  {
    href: "/athlete",
    label: "Dashboard",
    icon: <ClipboardList aria-hidden />,
    exact: true,
    alsoMatches: ["/athlete/profile", "/athlete/goals", "/athlete/roadmap", "/athlete/blocks"],
  },
  { href: "/athlete/check-ins", label: "Check-ins", icon: <NotebookPen aria-hidden /> },
];

export default async function V3AthleteLayout({ children }: LayoutProps<"/athlete">) {
  const user = await requireAthlete();
  const row = await db.query.users.findFirst({ columns: { timeZone: true }, where: eq(users.id, user.id) });
  return (
    <V3Shell user={user} nav={NAV} homeHref="/athlete/week">
      <SaveTimeZone saved={row?.timeZone ?? null} save={reportTimeZone} />
      {children}
    </V3Shell>
  );
}
