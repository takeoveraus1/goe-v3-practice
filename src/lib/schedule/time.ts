/**
 * Clock helpers for the weekly schedule. Session dates and times are stored as
 * the player's own local calendar values (YYYY-MM-DD and HH:MM), so all we need
 * is "what is the date and time right now in their time zone".
 */
import { isValidTimeZone } from "@/lib/dates";

export interface LocalNow {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24-hour */
  time: string;
}

export function localNow(timeZone: string, now: Date = new Date()): LocalNow {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  const clamped = Math.min(Math.max(total, 0), 23 * 60 + 59);
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

/** Has a session that ends at `endTime` on `date` finished, as of `now` (both local)? */
export function hasEnded(date: string, endTime: string, now: LocalNow): boolean {
  return date < now.date || (date === now.date && endTime <= now.time);
}

/** Minutes from the session's end until `now` (local; negative before it ends). */
export function minutesSinceEnd(date: string, endTime: string, now: LocalNow): number {
  const dayDiff = Math.round((Date.parse(`${now.date}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000);
  return dayDiff * 1440 + toMinutes(now.time) - toMinutes(endTime);
}

/** Hours rounded to the nearest quarter hour. */
export function roundToQuarter(hours: number): number {
  return Math.round(hours * 4) / 4;
}

/** "1.5 h", "45 min" */
export function formatHours(hours: number): string {
  if (hours > 0 && hours < 1) return `${Math.round(hours * 60)} min`;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(2).replace(/0$/, "")} h`;
}
