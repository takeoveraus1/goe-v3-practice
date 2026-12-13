"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { pinSection, useActiveSection } from "./use-active-section";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Only match the exact path (used for section roots like /athlete). */
  exact?: boolean;
  /** Other path prefixes that also count as this item (e.g. /coach/athletes for "Athletes"). */
  alsoMatches?: string[];
}

/** "/athlete#pathways" → ["/athlete", "pathways"]: a menu item for a section of the dashboard. */
function splitHref(href: string): [string, string | null] {
  const i = href.indexOf("#");
  return i < 0 ? [href, null] : [href.slice(0, i), href.slice(i + 1)];
}

function isActive(pathname: string, item: NavItem, activeSection: string | null): boolean {
  const [path, section] = splitHref(item.href);
  // A dashboard section: lit while it's on screen, or on one of its own pages.
  if (section && pathname === path) return activeSection === section;
  if (item.alsoMatches?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return true;
  if (section) return false;
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** The section on screen, when the page showing is the dashboard these items jump around. */
function useSections(items: NavItem[]) {
  const pathname = usePathname();
  const ids = items.flatMap((item) => {
    const [path, section] = splitHref(item.href);
    return section && path === pathname ? [section] : [];
  });
  return { pathname, activeSection: useActiveSection(ids) };
}

function onTap(item: NavItem) {
  const [, section] = splitHref(item.href);
  if (section) pinSection(section);
}

export function SidebarNav({ items, label = "Main" }: { items: NavItem[]; label?: string }) {
  const { pathname, activeSection } = useSections(items);
  return (
    <nav className="flex flex-col gap-1" aria-label={label}>
      {items.map((item) => {
        const active = isActive(pathname, item, activeSection);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => onTap(item)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors [&_svg]:size-[18px]",
              active ? "bg-accent-soft text-accent" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
            )}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabBar({ items }: { items: NavItem[] }) {
  const { pathname, activeSection } = useSections(items);
  if (!items.length) return null;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(pathname, item, activeSection);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => onTap(item)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium [&_svg]:size-5",
                  active ? "text-accent" : "text-ink-3 hover:text-ink",
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
