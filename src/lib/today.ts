import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_TIMEZONE } from "@/config/app";
import { isDemoMode } from "@/config/demo";
import { localNow, type LocalNow } from "@/lib/schedule/time";
import { addDays, todayIn } from "./dates";

export const TIMEZONE_COOKIE = "goe_tz";

/** Fast-forward for testing: how many days ahead this browser pretends it is. Practice/demo mode only. */
export const CLOCK_OFFSET_COOKIE = "goe_clock_offset";
export const MAX_CLOCK_OFFSET_DAYS = 180;

/** The viewer's time zone (reported by their browser), falling back to APP_TIMEZONE, then DEFAULT_TIMEZONE. */
export async function viewerTimeZone(): Promise<string> {
  const cookieStore = await cookies();
  let fromBrowser: string | undefined;
  try {
    const raw = cookieStore.get(TIMEZONE_COOKIE)?.value;
    fromBrowser = raw ? decodeURIComponent(raw) : undefined;
  } catch {
    // Malformed cookie – fall back to the default zone.
  }
  // todayIn() also falls back to UTC for anything that isn't a real IANA zone.
  return fromBrowser || process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
}

/** Days this browser has fast-forwarded (0 normally, and always 0 once demo mode is off). */
export async function clockOffsetDays(): Promise<number> {
  if (!isDemoMode()) return 0;
  const n = Number((await cookies()).get(CLOCK_OFFSET_COOKIE)?.value);
  return Number.isInteger(n) && n > 0 && n <= MAX_CLOCK_OFFSET_DAYS ? n : 0;
}

/**
 * Today's date (YYYY-MM-DD) for the person viewing the page – fast-forwarded if
 * they've turned that on. Everything that asks "what day is it?" goes through
 * this or viewerNow().
 */
export async function today(): Promise<string> {
  return addDays(todayIn(await viewerTimeZone()), await clockOffsetDays());
}

/** The viewer's local date and time now (date fast-forwarded the same way as today()). */
export async function viewerNow(): Promise<LocalNow> {
  const now = localNow(await viewerTimeZone());
  return { ...now, date: addDays(now.date, await clockOffsetDays()) };
}
