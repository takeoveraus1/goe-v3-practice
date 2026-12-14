"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PLAYER_PAGES } from "@/config/dashboard";
import { cn } from "@/lib/cn";

/**
 * The consultant's tabs for one player: the player's own pages (the same list
 * the player's menu is built from), then Check-ins.
 */
export function V3CoachTabs({ athleteId, unread }: { athleteId: string; unread: number }) {
  const pathname = usePathname();
  const base = `/coach/athletes/${athleteId}`;
  const under = (path: string) => pathname === `${base}${path}` || pathname.startsWith(`${base}${path}/`);
  const tabs = [
    ...PLAYER_PAGES.map((p) => ({
      href: `${base}${p.path}`,
      label: p.navLabel as string,
      active: (p.path === "" ? pathname === base : under(p.path)) || p.matches.some(under),
      dot: false,
    })),
    { href: `${base}/check-ins`, label: "Check-ins", active: under("/check-ins"), dot: unread > 0 },
  ];
  return (
    <nav aria-label="Athlete sections" className="-mx-4 mb-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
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
