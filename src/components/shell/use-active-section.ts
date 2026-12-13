"use client";

import { useEffect, useState } from "react";

/**
 * Which dashboard section is on screen, for lighting up its menu item as the
 * page scrolls. A tap on a menu item wins for a moment, so the item tapped
 * lights up even when the page can't scroll that section right to the top.
 */
const TOP_OFFSET = 120;
const PIN_MS = 900;
let pinned: { id: string; until: number } | null = null;
const listeners = new Set<() => void>();

/** Call when a section's menu item is tapped. */
export function pinSection(id: string) {
  pinned = { id, until: Date.now() + PIN_MS };
  listeners.forEach((l) => l());
}

export function useActiveSection(ids: readonly string[]): string | null {
  const key = ids.join(",");
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const list = key ? key.split(",") : [];
    if (!list.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (pinned && Date.now() < pinned.until && list.includes(pinned.id)) {
        setActive(pinned.id);
        return;
      }
      const present = list.filter((id) => document.getElementById(id));
      if (!present.length) return;
      let current = present[0];
      for (const id of present) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - TOP_OFFSET <= 0) current = id;
      }
      // Scrolled to the very bottom: the last section is the one being read.
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActive(atBottom ? present[present.length - 1] : current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    listeners.add(schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      listeners.delete(schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [key]);

  return key ? (active ?? key.split(",")[0]) : null;
}
