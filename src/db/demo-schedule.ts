/**
 * Demo weekly schedules for Jordan and Mia: last week fully logged, this week
 * partly logged with one finished session still waiting to be logged ("Log it"),
 * and the rest of the week planned. Dates are relative to "today".
 */
import { asc, eq, inArray } from "drizzle-orm";
import type { SessionType } from "./schema";
import { addDays, startOfWeek } from "../lib/dates";
import { roundToQuarter } from "../lib/schedule/time";
import { db } from "./index";
import { users, v3Blocks, v3SessionHours, v3SessionLogs, v3Sessions } from "./schema";

interface Template {
  /** 0 = Monday … 6 = Sunday */
  day: number;
  start: string;
  end: string;
  type: SessionType;
  title: string | [lastWeek: string, thisWeek: string];
  /** Positions of the block's focus areas this session works on. */
  focus: number[];
  journal?: { howItWent?: string; feeling?: number; confidence?: number; notes?: string };
  /** Logged as "didn't happen" last week. */
  skippedLastWeek?: string;
}

/**
 * Demo mobile numbers, from the range Australia's ACMA sets aside for fiction.
 * Demo accounts are never texted anyway (see isDemoAddress).
 */
const DEMO_PHONES: Record<string, string> = {
  "jordan@goe.test": "+61491570156",
  "mia@goe.test": "+61491570157",
};

const SCHEDULES: Record<string, { week: Template[] }> = {
  "jordan@goe.test": {
    week: [
      { day: 0, start: "06:30", end: "07:30", type: "workout", title: "Lower body + conditioning", focus: [3], journal: { feeling: 3, confidence: 4 } },
      {
        day: 1,
        start: "17:00",
        end: "18:30",
        type: "training",
        title: "Team practice",
        focus: [0, 1],
        journal: { howItWent: "Full-court pressure drill – only one turnover in four reps.", feeling: 4, confidence: 4 },
      },
      {
        day: 2,
        start: "06:30",
        end: "07:15",
        type: "workout",
        title: "Shooting – 5-spot test",
        focus: [2],
        journal: { howItWent: "58/100. Best score this block.", feeling: 4, confidence: 4, notes: "Feet set before the catch made the difference. Keep the same routine before every rep." },
      },
      { day: 3, start: "17:00", end: "18:30", type: "training", title: "Team practice", focus: [0, 1], journal: { feeling: 3, confidence: 3, howItWent: "Missed two late screen calls in the scrimmage." } },
      { day: 4, start: "07:00", end: "07:45", type: "workout", title: "Conditioning – 2 km + shuttles", focus: [3], journal: { howItWent: "2 km in 7:18.", feeling: 4, confidence: 4 } },
      {
        day: 5,
        start: "14:00",
        end: "15:30",
        type: "game",
        title: ["vs Knox Raiders", "vs Bulleen Boomers"],
        focus: [0, 1],
        journal: {
          howItWent: "Won by 9. Two turnovers, both in the third quarter.",
          feeling: 4,
          confidence: 4,
          notes: "Legs went a bit in the last 6 minutes again. Coach said my talking on defence was the best it's been.",
        },
      },
    ],
  },
  "mia@goe.test": {
    week: [
      { day: 0, start: "16:00", end: "16:45", type: "workout", title: "Physio program", focus: [0], journal: { feeling: 4, confidence: 3 } },
      {
        day: 1,
        start: "18:00",
        end: "19:30",
        type: "training",
        title: "Team practice",
        focus: [1, 2],
        journal: { howItWent: "Slid hard in the shell drill without thinking about the ankle.", feeling: 4, confidence: 4 },
      },
      {
        day: 2,
        start: "16:00",
        end: "16:45",
        type: "workout",
        title: "Physio program",
        focus: [0],
        journal: { feeling: 3, confidence: 3 },
        skippedLastWeek: "Exam the next morning – did the program on Thursday instead.",
      },
      { day: 3, start: "18:00", end: "19:30", type: "training", title: "Team practice", focus: [1, 2], journal: { howItWent: "Attacked closeouts – two and-ones in the scrimmage.", feeling: 5, confidence: 4 } },
      { day: 4, start: "16:00", end: "16:45", type: "workout", title: "Physio program + hops", focus: [0], journal: { howItWent: "Hop test 95% of the right side.", feeling: 4, confidence: 4 } },
      {
        day: 6,
        start: "10:00",
        end: "11:30",
        type: "game",
        title: ["vs Dandenong Rangers", "vs Sandringham Sabres"],
        focus: [1, 2],
        journal: {
          howItWent: "22 minutes, no pain. Guarded their best wing in the second half.",
          feeling: 4,
          confidence: 4,
          notes: "First game I didn't think about the ankle at all. Want to keep attacking the closeout – I passed up two drives.",
        },
      },
    ],
  },
};

/** Hours split across the session's focus areas, to the nearest quarter. */
function splitHours(start: string, end: string, count: number): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return roundToQuarter((eh * 60 + em - (sh * 60 + sm)) / 60 / count);
}

/**
 * Adds the demo schedule for each demo athlete who doesn't have any sessions yet.
 * Never touches anyone else. Returns how many athletes got one.
 */
export async function seedDemoSchedules(today: string): Promise<number> {
  const demo = await db.query.users.findMany({ columns: { id: true, email: true }, where: inArray(users.email, Object.keys(SCHEDULES)) });
  const thisMonday = startOfWeek(today);
  let seeded = 0;

  for (const person of demo) {
    const existing = await db.query.v3Sessions.findFirst({ columns: { id: true }, where: eq(v3Sessions.athleteId, person.id) });
    if (existing) continue;
    const { week } = SCHEDULES[person.email];
    const blocks = await db.query.v3Blocks.findMany({
      where: eq(v3Blocks.athleteId, person.id),
      orderBy: [asc(v3Blocks.startDate)],
      with: { categories: { orderBy: (c, { asc }) => [asc(c.position)] } },
    });

    const planned = [0, 1].flatMap((w) =>
      week.map((t) => {
        const date = addDays(thisMonday, (w - 1) * 7 + t.day);
        const block = blocks.find((b) => b.startDate <= date && date <= b.endDate) ?? null;
        const categoryIds = t.focus.map((i) => block?.categories[i]?.id).filter((id): id is string => Boolean(id));
        return { t, date, lastWeek: w === 0, block, categoryIds };
      }),
    );
    // The most recent session before today stays unlogged, so the demo shows "Log it".
    const past = planned.filter((p) => p.date < today);
    const waiting = past.at(-1);

    for (const p of planned) {
      const [session] = await db
        .insert(v3Sessions)
        .values({
          athleteId: person.id,
          blockId: p.block?.id ?? null,
          date: p.date,
          startTime: p.t.start,
          endTime: p.t.end,
          type: p.t.type,
          title: typeof p.t.title === "string" ? p.t.title : p.t.title[p.lastWeek ? 0 : 1],
          plannedCategoryIds: p.categoryIds,
          createdBy: person.id,
          createdAt: Date.parse(`${addDays(thisMonday, p.lastWeek ? -8 : -1)}T09:00:00Z`),
        })
        .returning({ id: v3Sessions.id });
      if (p.date >= today || p === waiting) continue;

      const loggedAt = Date.parse(`${p.date}T${p.t.end}:00Z`) + 45 * 60_000;
      if (p.lastWeek && p.t.skippedLastWeek) {
        await db.insert(v3SessionLogs).values({ sessionId: session.id, completed: false, howItWent: p.t.skippedLastWeek, loggedAt });
        continue;
      }
      const j = p.t.journal ?? {};
      await db.insert(v3SessionLogs).values({
        sessionId: session.id,
        completed: true,
        howItWent: j.howItWent ?? null,
        feeling: j.feeling ?? null,
        confidence: j.confidence ?? null,
        notes: j.notes ?? null,
        loggedAt,
      });
      if (p.categoryIds.length) {
        const each = splitHours(p.t.start, p.t.end, p.categoryIds.length);
        await db.insert(v3SessionHours).values(p.categoryIds.map((categoryId) => ({ sessionId: session.id, categoryId, hours: each })));
      }
    }

    seeded++;
  }
  return seeded;
}

/** Gives demo athletes their demo mobile number if they don't have one. Never touches anyone else. */
export async function topUpDemoPhones(): Promise<number> {
  let updated = 0;
  for (const [email, phone] of Object.entries(DEMO_PHONES)) {
    const user = await db.query.users.findFirst({ columns: { id: true, phone: true }, where: eq(users.email, email) });
    if (!user || user.phone) continue;
    await db.update(users).set({ phone }).where(eq(users.id, user.id));
    updated++;
  }
  return updated;
}
