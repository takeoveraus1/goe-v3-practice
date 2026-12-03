/**
 * The sums behind the end-of-block report. Pure – no database – so each rule
 * is unit-tested.
 */
import type { V3Trend } from "@/config/v3";
import { daysBetween } from "@/lib/dates";
import { roundToQuarter } from "@/lib/schedule/time";

export type Direction = "up" | "steady" | "down";

export interface TrendSummary {
  up: number;
  same: number;
  down: number;
  /** Weeks with a rating. */
  rated: number;
  /** Which way the area went over the block; null when nothing was rated. */
  overall: Direction | null;
  /** The most recent rating. */
  latest: V3Trend | null;
}

/** Up/same/down counts and the overall direction of one focus area. */
export function summarizeTrends(weekly: ReadonlyArray<V3Trend | null>): TrendSummary {
  const up = weekly.filter((t) => t === "up").length;
  const same = weekly.filter((t) => t === "same").length;
  const down = weekly.filter((t) => t === "down").length;
  const rated = up + same + down;
  let overall: Direction | null = null;
  if (rated > 0) {
    if (up > down && up >= same) overall = "up";
    else if (down > up && down >= same) overall = "down";
    else overall = "steady";
  }
  const latest = [...weekly].reverse().find((t): t is V3Trend => t !== null) ?? null;
  return { up, same, down, rated, overall, latest };
}

export const DIRECTION_TEXT: Record<Direction, string> = {
  up: "Mostly trending up",
  steady: "Holding steady",
  down: "Mostly trending down",
};

/** Hours on one focus area in each week of the block (index 0 = week 1), to the quarter hour. */
export function hoursByWeek(
  entries: ReadonlyArray<{ date: string; hours: number }>,
  blockStart: string,
  weeks: number,
): number[] {
  const totals = Array.from({ length: weeks }, () => 0);
  for (const e of entries) {
    const week = Math.floor(daysBetween(blockStart, e.date) / 7);
    if (week >= 0 && week < weeks) totals[week] += e.hours;
  }
  return totals.map(roundToQuarter);
}

export interface RatingSummary {
  count: number;
  /** One decimal place; null with no ratings. */
  average: number | null;
  /** Second half of the block against the first (needs at least 2 ratings). */
  direction: Direction | null;
}

/**
 * How a 1–5 rating (feeling, confidence) went over the block: the average, and
 * whether the later sessions scored at least half a point higher or lower than
 * the earlier ones.
 */
export function summarizeRatings(ratings: ReadonlyArray<{ date: string; value: number }>): RatingSummary {
  const sorted = [...ratings].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const count = sorted.length;
  if (count === 0) return { count, average: null, direction: null };
  const mean = (xs: typeof sorted) => xs.reduce((n, r) => n + r.value, 0) / xs.length;
  const average = Math.round(mean(sorted) * 10) / 10;
  if (count < 2) return { count, average, direction: null };
  const half = Math.floor(count / 2);
  const diff = mean(sorted.slice(count - half)) - mean(sorted.slice(0, half));
  return { count, average, direction: diff >= 0.5 ? "up" : diff <= -0.5 ? "down" : "steady" };
}

/** "3 of 5 steps done" style progress for a goal. */
export function stepProgress(steps: ReadonlyArray<{ done: boolean }>): { done: number; total: number; fraction: number } {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, fraction: steps.length ? done / steps.length : 0 };
}

/** Hours against a target: "45 min of 3 h", as a 0–1 fraction (capped for bars) and a percentage. */
export function targetProgress(actual: number, target: number | null): { fraction: number; percent: number } | null {
  if (!target || target <= 0) return null;
  const ratio = actual / target;
  return { fraction: Math.min(ratio, 1), percent: Math.round(ratio * 100) };
}
