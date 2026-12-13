/**
 * Player Development, week by week: a training block split into its weeks
 * (Monday to Sunday), each with the sessions planned in it. Pure – no
 * database – so it's easy to test and to change.
 */
import { addDays, formatDate } from "@/lib/dates";

export type WeekPhase = "past" | "current" | "upcoming";

export interface BlockWeek<T> {
  /** 1 for the block's first week. */
  number: number;
  /** Monday, YYYY-MM-DD. */
  start: string;
  /** Sunday, YYYY-MM-DD. */
  end: string;
  phase: WeekPhase;
  sessions: T[];
}

/** The block's weeks in order, each with its sessions (kept in the order given). */
export function blockWeeks<T extends { date: string }>(block: { startDate: string; endDate: string }, sessions: readonly T[], today: string): BlockWeek<T>[] {
  const weeks: BlockWeek<T>[] = [];
  for (let start = block.startDate, number = 1; start <= block.endDate; start = addDays(start, 7), number++) {
    const sunday = addDays(start, 6);
    const end = sunday < block.endDate ? sunday : block.endDate;
    weeks.push({
      number,
      start,
      end,
      phase: today < start ? "upcoming" : today > end ? "past" : "current",
      sessions: sessions.filter((s) => s.date >= start && s.date <= end),
    });
  }
  return weeks;
}

/** The week shown open: this week, or else the next one coming up, or else the last. */
export function openWeekNumber(weeks: ReadonlyArray<BlockWeek<unknown>>): number | null {
  return (weeks.find((w) => w.phase === "current") ?? weeks.find((w) => w.phase === "upcoming") ?? weeks.at(-1))?.number ?? null;
}

const dayMonth = (iso: string) => formatDate(iso, { weekday: "short", day: "numeric", month: "short" });

/** "Week beginning Mon, 23 Nov – Week ending Sun, 29 Nov" */
export function weekHeading(week: { start: string; end: string }): string {
  return `Week beginning ${dayMonth(week.start)} – Week ending ${dayMonth(week.end)}`;
}
