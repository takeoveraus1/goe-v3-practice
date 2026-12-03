/**
 * One-off tidy-up, safe to run on every deploy: blocks made before blocks ran
 * Monday–Sunday are moved back to the Monday of their first week (review points
 * move with them) and their last week is rounded out to a Sunday. A block that
 * would then run into the next one stops the day before it. Blocks that already
 * line up are left alone, so running it again changes nothing.
 */
import { asc, eq } from "drizzle-orm";
import { addDays, weekdayIndex } from "../lib/dates";
import { db } from "./index";
import { v3Blocks } from "./schema";

export async function alignBlocksToWeeks(): Promise<number> {
  const blocks = await db.query.v3Blocks.findMany({
    columns: { id: true, athleteId: true, startDate: true, endDate: true, reviewPoints: true },
    orderBy: [asc(v3Blocks.athleteId), asc(v3Blocks.startDate)],
  });
  let changed = 0;
  const byAthlete = new Map<string, typeof blocks>();
  for (const b of blocks) byAthlete.set(b.athleteId, [...(byAthlete.get(b.athleteId) ?? []), b]);

  for (const list of byAthlete.values()) {
    const moved = list.map((b) => {
      const shift = -weekdayIndex(b.startDate);
      const startDate = addDays(b.startDate, shift);
      const shiftedEnd = addDays(b.endDate, shift);
      const endDate = addDays(shiftedEnd, 6 - weekdayIndex(shiftedEnd));
      return { ...b, shift, startDate, endDate };
    });
    for (let i = 0; i < moved.length; i++) {
      const b = moved[i];
      const next = moved[i + 1];
      if (next && b.endDate >= next.startDate) b.endDate = addDays(next.startDate, -1);
      const original = list[i];
      if (b.startDate === original.startDate && b.endDate === original.endDate) continue;
      const reviewPoints = original.reviewPoints.map((r) => {
        const date = addDays(r.date, b.shift);
        return { ...r, date: date < b.startDate ? b.startDate : date > b.endDate ? b.endDate : date };
      });
      await db.update(v3Blocks).set({ startDate: b.startDate, endDate: b.endDate, reviewPoints }).where(eq(v3Blocks.id, b.id));
      changed++;
    }
  }
  return changed;
}
