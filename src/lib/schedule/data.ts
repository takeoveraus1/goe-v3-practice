import "server-only";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { v3Blocks, v3NotificationPrefs, v3SessionHours, v3Sessions, type ReminderMode, type V3Session, type V3SessionLog } from "@/db/schema";
import { addDays } from "@/lib/dates";

/** What the weekly schedule shows, read for one player. */

export interface ScheduleBlock {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  categories: Array<{ id: string; name: string }>;
}

export interface WeekSession extends V3Session {
  log: V3SessionLog | null;
  hours: Array<{ categoryId: string; hours: number }>;
  totalHours: number;
}

export async function getScheduleBlocks(athleteId: string): Promise<ScheduleBlock[]> {
  const blocks = await db.query.v3Blocks.findMany({
    where: eq(v3Blocks.athleteId, athleteId),
    orderBy: [asc(v3Blocks.startDate)],
    with: { categories: { orderBy: (c, { asc }) => [asc(c.position)] } },
  });
  return blocks.map((b) => ({
    id: b.id,
    name: b.name,
    startDate: b.startDate,
    endDate: b.endDate,
    categories: b.categories.map((c) => ({ id: c.id, name: c.name })),
  }));
}

export function blockForDate(blocks: readonly ScheduleBlock[], date: string): ScheduleBlock | null {
  return blocks.find((b) => b.startDate <= date && date <= b.endDate) ?? null;
}

function toWeekSession(s: V3Session & { log: V3SessionLog | null; hours: Array<{ categoryId: string; hours: number }> }): WeekSession {
  return { ...s, totalHours: s.hours.reduce((sum, h) => sum + h.hours, 0) };
}

/** Sessions between two dates (inclusive), in day and start-time order. */
export async function getSessionsBetween(athleteId: string, from: string, to: string): Promise<WeekSession[]> {
  const rows = await db.query.v3Sessions.findMany({
    where: and(eq(v3Sessions.athleteId, athleteId), gte(v3Sessions.date, from), lte(v3Sessions.date, to)),
    orderBy: [asc(v3Sessions.date), asc(v3Sessions.startTime)],
    with: { log: true, hours: { columns: { categoryId: true, hours: true } } },
  });
  return rows.map(toWeekSession);
}

export async function getSession(sessionId: string): Promise<WeekSession | null> {
  const row = await db.query.v3Sessions.findFirst({
    where: eq(v3Sessions.id, sessionId),
    with: { log: true, hours: { columns: { categoryId: true, hours: true } } },
  });
  return row ? toWeekSession(row) : null;
}

/** Hours per focus area across the sessions between two dates. */
export async function hoursByCategory(athleteId: string, from: string, to: string): Promise<Map<string, number>> {
  const sessionIds = (
    await db.query.v3Sessions.findMany({
      columns: { id: true },
      where: and(eq(v3Sessions.athleteId, athleteId), gte(v3Sessions.date, from), lte(v3Sessions.date, to)),
    })
  ).map((s) => s.id);
  const totals = new Map<string, number>();
  if (sessionIds.length === 0) return totals;
  const rows = await db.query.v3SessionHours.findMany({ where: inArray(v3SessionHours.sessionId, sessionIds) });
  for (const r of rows) totals.set(r.categoryId, (totals.get(r.categoryId) ?? 0) + r.hours);
  return totals;
}

export interface ReminderPrefs {
  mode: ReminderMode;
  emailOn: boolean;
  smsOn: boolean;
}

/** A player's reminder settings. No row yet = the defaults: after each session, by email. */
export async function getReminderPrefs(athleteId: string): Promise<ReminderPrefs> {
  const prefs = await db.query.v3NotificationPrefs.findFirst({ where: eq(v3NotificationPrefs.athleteId, athleteId) });
  return { mode: prefs?.mode ?? "per_session", emailOn: prefs?.emailOn ?? true, smsOn: prefs?.smsOn ?? false };
}

/** Whether the previous week has sessions that could be copied into this one. */
export async function previousWeekCount(athleteId: string, weekStart: string): Promise<number> {
  const rows = await db.query.v3Sessions.findMany({
    columns: { id: true },
    where: and(eq(v3Sessions.athleteId, athleteId), gte(v3Sessions.date, addDays(weekStart, -7)), lte(v3Sessions.date, addDays(weekStart, -1))),
  });
  return rows.length;
}
