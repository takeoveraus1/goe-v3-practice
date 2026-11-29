/**
 * Pure helpers for the "This week" screen – no database, easy to test.
 */
import { formatDate, isIsoDate, minutesBetween, startOfWeek } from "@/lib/dates";
import { hasEnded, roundToQuarter, type LocalNow } from "./time";

export type SessionStatus = "logged" | "skipped" | "to_log" | "planned";

/** Logged, didn't happen, finished but not logged yet, or still to come. */
export function sessionStatus(session: { date: string; endTime: string; log: { completed: boolean } | null }, now: LocalNow): SessionStatus {
  if (session.log) return session.log.completed ? "logged" : "skipped";
  return hasEnded(session.date, session.endTime, now) ? "to_log" : "planned";
}

/** The Monday of the week asked for in the URL, or of the current week. */
export function weekFromParam(value: unknown, today: string): string {
  return typeof value === "string" && isIsoDate(value) ? startOfWeek(value) : startOfWeek(today);
}

/** "24–30 Nov", or "29 Dec – 4 Jan" when the week crosses a month. */
export function weekLabel(monday: string, sunday: string): string {
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7);
  return sameMonth
    ? `${formatDate(monday, { day: "numeric" })}–${formatDate(sunday, { day: "numeric", month: "short" })}`
    : `${formatDate(monday)} – ${formatDate(sunday)}`;
}

/** Session length in hours, to the nearest quarter. */
export function sessionLengthHours(startTime: string, endTime: string): number {
  return roundToQuarter(minutesBetween(startTime, endTime) / 60);
}

/**
 * What to pre-fill in the log form so most players just tap Save: hours already
 * logged if there are any; otherwise the whole session on the focus area when
 * it's obvious which one (one planned, or a block with only one).
 */
export function suggestedHours(
  session: { startTime: string; endTime: string; plannedCategoryIds: readonly string[] },
  categoryIds: readonly string[],
  logged: ReadonlyArray<{ categoryId: string; hours: number }> | null,
): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(categoryIds.map((id) => [id, 0]));
  if (logged) {
    for (const h of logged) if (h.categoryId in out) out[h.categoryId] = h.hours;
    return out;
  }
  const planned = session.plannedCategoryIds.filter((id) => id in out);
  const only = planned.length === 1 ? planned[0] : planned.length === 0 && categoryIds.length === 1 ? categoryIds[0] : null;
  if (only) out[only] = sessionLengthHours(session.startTime, session.endTime);
  return out;
}
