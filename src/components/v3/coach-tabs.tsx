"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DASHBOARD_SECTIONS, SECTION_PAGES } from "@/config/dashboard";
import { cn } from "@/lib/cn";
import { pinSection, useActiveSection } from "@/components/shell/use-active-section";

/**
 * The consultant's tabs for one player: the dashboard's sections (the same
 * list the player's own menu is built from), then Check-ins. On the dashboard
 * the section on screen is lit; on a section's own pages, that section is.
 */
export function V3CoachTabs({ athleteId, unread }: { athleteId: string; unread: number }) {
  const pathname = usePathname();
  const base = `/coach/athletes/${athleteId}`;
  const onDashboard = pathname === base;
  const active = useActiveSection(onDashboard ? DASHBOARD_SECTIONS.map((s) => s.id) : []);
  const under = (path: string) => pathname === `${base}${path}` || pathname.startsWith(`${base}${path}/`);
  const tabs = [
    ...DASHBOARD_SECTIONS.map((s) => ({
      href: `${base}#${s.id}`,
      section: s.id as string | null,
      label: s.navLabel as string,
      active: onDashboard ? active === s.id : SECTION_PAGES[s.id].some(under),
      dot: false,
    })),
    { href: `${base}/check-ins`, section: null, label: "Check-ins", active: under("/check-ins"), dot: unread > 0 },
  ];
  return (
    <nav aria-label="Athlete sections" className="-mx-4 mb-6 overflow-x-auto border-b border-line bg-canvas/95 px-4 backdrop-blur sm:mx-0 sm:px-0 lg:sticky lg:top-0 lg:z-10">
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              onClick={() => (tab.section ? pinSection(tab.section) : undefined)}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "relative inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                tab.active ? "border-practice text-ink" : "border-transparent text-ink-3 hover:text-ink",
              )}
            >
              {tab.label}
              {tab.dot ? <span className="size-1.5 rounded-full bg-warn" aria-label={`${unread} without feedback`} role="img" /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
