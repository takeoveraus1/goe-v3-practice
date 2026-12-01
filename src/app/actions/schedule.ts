"use server";

/**
 * Weekly schedule and session logging. A player plans their own week; a coach
 * can do it for a player on their roster.
 */
import { and, eq, gte, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_HOURS_PER_AREA, MAX_REPEAT_WEEKS } from "@/config/schedule";
import { db } from "@/db";
import { SESSION_TYPES, v3SessionHours, v3SessionLogs, v3Sessions } from "@/db/schema";
import { authorizeAthleteAccess, type SessionUser } from "@/lib/auth/dal";
import { addDays, isIsoDate, startOfWeek } from "@/lib/dates";
import { invalid, type FormState } from "@/lib/form-state";
import { blockForDate, getScheduleBlocks, type ScheduleBlock } from "@/lib/schedule/data";
import { roundToQuarter } from "@/lib/schedule/time";
import { featureBlocked } from "@/lib/tiers";
import { optionalText, time } from "@/lib/validation";

const NOT_ALLOWED: FormState = { error: "You can't change this schedule." };

function weekPath(user: SessionUser, athleteId: string, date: string, saved?: string): string {
  const query = `week=${startOfWeek(date)}${saved ? `&saved=${saved}` : ""}`;
  return user.role === "coach" ? `/coach/athletes/${athleteId}/week?${query}` : `/athlete/week?${query}`;
}

function refresh() {
  revalidatePath("/", "layout");
}

/** Planned focus areas must belong to the block the date falls in. */
function plannedFor(blocks: readonly ScheduleBlock[], date: string, ids: readonly string[]): { blockId: string | null; planned: string[] } {
  const block = blockForDate(blocks, date);
  const allowed = new Set(block?.categories.map((c) => c.id) ?? []);
  return { blockId: block?.id ?? null, planned: [...new Set(ids)].filter((id) => allowed.has(id)) };
}

const sessionSchema = z
  .object({
    athleteId: z.string().min(1),
    date: z.string().refine(isIsoDate, "Choose a day."),
    startTime: time,
    endTime: time,
    type: z.enum(SESSION_TYPES, { message: "Workout, training or game?" }),
    title: optionalText(60),
  })
  .refine((v) => v.endTime > v.startTime, { path: ["endTime"], message: "The end time has to be after the start time." });

function parseSession(formData: FormData) {
  return sessionSchema.safeParse({
    athleteId: formData.get("athleteId"),
    date: formData.get("date") ?? "",
    startTime: formData.get("startTime") ?? "",
    endTime: formData.get("endTime") ?? "",
    type: formData.get("type") ?? undefined,
    title: formData.get("title") ?? undefined,
  });
}

export async function addSession(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseSession(formData);
  if (!parsed.success) return invalid(parsed.error);
  const repeatWeeks = Number(formData.get("repeatWeeks") ?? 0);
  if (!Number.isInteger(repeatWeeks) || repeatWeeks < 0 || repeatWeeks > MAX_REPEAT_WEEKS) {
    return { error: "Please fix the highlighted fields.", fieldErrors: { repeatWeeks: `Repeat for up to ${MAX_REPEAT_WEEKS} weeks.` } };
  }
  const { athleteId, date, ...session } = parsed.data;
  const user = await authorizeAthleteAccess(athleteId);
  if (!user) return NOT_ALLOWED;
  const blocked = await featureBlocked(user, athleteId, "schedule");
  if (blocked) return { error: blocked };

  const blocks = await getScheduleBlocks(athleteId);
  const requested = formData.getAll("plannedCategoryIds").map(String);
  const seriesId = repeatWeeks > 0 ? crypto.randomUUID() : null;
  const now = Date.now();
  await db.insert(v3Sessions).values(
    Array.from({ length: repeatWeeks + 1 }, (_, week) => {
      const day = addDays(date, week * 7);
      const { blockId, planned } = plannedFor(blocks, day, requested);
      return { athleteId, date: day, ...session, blockId, plannedCategoryIds: planned, seriesId, createdBy: user.id, createdAt: now };
    }),
  );
  refresh();
  redirect(weekPath(user, athleteId, date, repeatWeeks > 0 ? "repeated" : "added"));
}

export async function updateSession(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseSession(formData);
  if (!parsed.success) return invalid(parsed.error);
  const sessionId = String(formData.get("sessionId") ?? "");
  const existing = await db.query.v3Sessions.findFirst({ where: eq(v3Sessions.id, sessionId) });
  if (!existing || existing.athleteId !== parsed.data.athleteId) return { error: "That session no longer exists." };
  const user = await authorizeAthleteAccess(existing.athleteId);
  if (!user) return NOT_ALLOWED;
  const blocked = await featureBlocked(user, existing.athleteId, "schedule");
  if (blocked) return { error: blocked };

  const { athleteId, date, ...session } = parsed.data;
  const blocks = await getScheduleBlocks(athleteId);
  const { blockId, planned } = plannedFor(blocks, date, formData.getAll("plannedCategoryIds").map(String));
  await db.transaction(async (tx) => {
    await tx.update(v3Sessions).set({ date, ...session, blockId, plannedCategoryIds: planned, updatedAt: Date.now() }).where(eq(v3Sessions.id, sessionId));
    // Hours logged against focus areas of a different block no longer apply.
    if (blockId !== existing.blockId) await tx.delete(v3SessionHours).where(eq(v3SessionHours.sessionId, sessionId));
  });
  refresh();
  redirect(weekPath(user, athleteId, date, "updated"));
}

export async function deleteSession(formData: FormData): Promise<void> {
  const sessionId = String(formData.get("sessionId") ?? "");
  const scope = formData.get("scope") === "following" ? "following" : "one";
  const existing = await db.query.v3Sessions.findFirst({ where: eq(v3Sessions.id, sessionId) });
  if (!existing) redirect("/athlete/week");
  const user = await authorizeAthleteAccess(existing.athleteId);
  if (!user || (await featureBlocked(user, existing.athleteId, "schedule"))) redirect("/athlete/week");
  if (scope === "following" && existing.seriesId) {
    await db
      .delete(v3Sessions)
      .where(and(eq(v3Sessions.athleteId, existing.athleteId), eq(v3Sessions.seriesId, existing.seriesId), gte(v3Sessions.date, existing.date)));
  } else {
    await db.delete(v3Sessions).where(eq(v3Sessions.id, existing.id));
  }
  refresh();
  redirect(weekPath(user, existing.athleteId, existing.date, "deleted"));
}

/** Copy every session from the previous week into this one (skipping any already there). */
export async function copyLastWeek(formData: FormData): Promise<void> {
  const athleteId = String(formData.get("athleteId") ?? "");
  const weekStart = String(formData.get("weekStart") ?? "");
  const user = await authorizeAthleteAccess(athleteId);
  if (!user || !isIsoDate(weekStart) || (await featureBlocked(user, athleteId, "schedule"))) redirect("/athlete/week");
  const monday = startOfWeek(weekStart);
  const [previous, current, blocks] = await Promise.all([
    db.query.v3Sessions.findMany({
      where: and(eq(v3Sessions.athleteId, athleteId), gte(v3Sessions.date, addDays(monday, -7)), lte(v3Sessions.date, addDays(monday, -1))),
    }),
    db.query.v3Sessions.findMany({ where: and(eq(v3Sessions.athleteId, athleteId), gte(v3Sessions.date, monday), lte(v3Sessions.date, addDays(monday, 6))) }),
    getScheduleBlocks(athleteId),
  ]);
  const key = (s: { date: string; startTime: string; type: string; title: string | null }) => `${s.date}|${s.startTime}|${s.type}|${s.title ?? ""}`;
  const existing = new Set(current.map(key));
  const now = Date.now();
  const copies = previous
    .map((s) => ({ ...s, date: addDays(s.date, 7) }))
    .filter((s) => !existing.has(key(s)))
    .map((s) => {
      const { blockId, planned } = plannedFor(blocks, s.date, s.plannedCategoryIds);
      return {
        athleteId,
        date: s.date,
        startTime: s.startTime,
        endTime: s.endTime,
        type: s.type,
        title: s.title,
        blockId,
        plannedCategoryIds: planned,
        createdBy: user.id,
        createdAt: now,
      };
    });
  if (copies.length) await db.insert(v3Sessions).values(copies);
  refresh();
  redirect(weekPath(user, athleteId, monday, "copied"));
}

const logSchema = z.object({
  sessionId: z.string().min(1),
  completed: z.enum(["yes", "no"], { message: "Did this session happen?" }),
  howItWent: optionalText(2000),
  notes: optionalText(4000),
});

const scale = (value: FormDataEntryValue | null) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

/** Log a session: did it happen, hours on each focus area, how it went, how they felt, confidence, anything else. */
export async function logSession(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = logSchema.safeParse({
    sessionId: formData.get("sessionId"),
    completed: formData.get("completed") ?? undefined,
    howItWent: formData.get("howItWent") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) return invalid(parsed.error);
  const session = await db.query.v3Sessions.findFirst({ where: eq(v3Sessions.id, parsed.data.sessionId) });
  if (!session) return { error: "That session no longer exists." };
  const user = await authorizeAthleteAccess(session.athleteId);
  if (!user) return NOT_ALLOWED;
  const blocked = await featureBlocked(user, session.athleteId, "schedule");
  if (blocked) return { error: blocked };

  const completed = parsed.data.completed === "yes";
  const block = blockForDate(await getScheduleBlocks(session.athleteId), session.date);
  const fieldErrors: Record<string, string> = {};
  const hours = completed
    ? (block?.categories ?? [])
        .map((c) => {
          const raw = String(formData.get(`hours.${c.id}`) ?? "").trim();
          const value = raw === "" ? 0 : Number(raw);
          if (!Number.isFinite(value) || value < 0 || value > MAX_HOURS_PER_AREA) {
            fieldErrors[`hours.${c.id}`] = `Between 0 and ${MAX_HOURS_PER_AREA} hours.`;
            return null;
          }
          return { categoryId: c.id, hours: roundToQuarter(value) };
        })
        .filter((h): h is { categoryId: string; hours: number } => Boolean(h && h.hours > 0))
    : [];
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const now = Date.now();
  const log = {
    completed,
    howItWent: parsed.data.howItWent,
    feeling: scale(formData.get("feeling")),
    confidence: scale(formData.get("confidence")),
    notes: parsed.data.notes,
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(v3SessionLogs)
      .values({ sessionId: session.id, ...log, loggedAt: now })
      .onConflictDoUpdate({ target: v3SessionLogs.sessionId, set: { ...log, updatedAt: now } });
    await tx.delete(v3SessionHours).where(eq(v3SessionHours.sessionId, session.id));
    if (hours.length) await tx.insert(v3SessionHours).values(hours.map((h) => ({ sessionId: session.id, ...h })));
  });
  refresh();
  redirect(weekPath(user, session.athleteId, session.date, completed ? "logged" : "skipped"));
}
