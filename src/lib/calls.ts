/**
 * The 20-minute end-of-block call with the consultant (Self-directed). It's flagged from a
 * week before a block ends until two weeks after, so the player knows it's
 * coming and the consultant can see who's due. Pure: no database.
 */
import { daysBetween } from "@/lib/dates";

export const CALL_LEAD_DAYS = 7;
export const CALL_FOLLOW_UP_DAYS = 14;

export interface CallBlock {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export type EndOfBlockCall<B extends CallBlock = CallBlock> =
  /** The block ends within the next week. */
  | { phase: "soon"; block: B; daysToGo: number }
  /** The block finished in the last two weeks: time for the call. */
  | { phase: "due"; block: B; daysAgo: number };

/** The block whose end-of-block call is coming up or due, if any – a finished block's call comes first. */
export function endOfBlockCall<B extends CallBlock>(blocks: readonly B[], today: string): EndOfBlockCall<B> | null {
  const finished = blocks
    .map((block) => ({ block, daysAgo: daysBetween(block.endDate, today) }))
    .filter((b) => b.daysAgo >= 1 && b.daysAgo <= CALL_FOLLOW_UP_DAYS)
    .sort((a, b) => a.daysAgo - b.daysAgo)[0];
  if (finished) return { phase: "due", ...finished };
  const ending = blocks
    .filter((block) => block.startDate <= today)
    .map((block) => ({ block, daysToGo: daysBetween(today, block.endDate) }))
    .filter((b) => b.daysToGo >= 0 && b.daysToGo <= CALL_LEAD_DAYS)
    .sort((a, b) => a.daysToGo - b.daysToGo)[0];
  return ending ? { phase: "soon", ...ending } : null;
}
