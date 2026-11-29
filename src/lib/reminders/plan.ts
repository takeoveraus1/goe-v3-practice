/**
 * Which post-session reminders are due right now. Pure: no database, no clock
 * of its own – the caller passes "now" – so every rule here is unit-tested.
 *
 *   per_session (default): 15 minutes after a session's end time, if it isn't
 *     logged yet, one reminder for that session.
 *   daily_digest: one reminder per day covering that day's unlogged sessions,
 *     sent at 8pm local time, or 15 minutes after the day's last session ends
 *     if that's later.
 *   off: nothing.
 *
 * Everything is in the player's own time zone. Sessions that ended more than a
 * day ago are left alone, so a late or first run never sends a pile of old
 * reminders. The dedupe key stops the same reminder going out twice.
 */
import { REMINDER_DELAY_MINUTES } from "@/config/schedule";
import type { ReminderMode, SessionType } from "@/db/schema";
import { fromMinutes, minutesSinceEnd, toMinutes, type LocalNow } from "@/lib/schedule/time";

export const REMINDER_LOOKBACK_MINUTES = 24 * 60;
export const DIGEST_TIME = "20:00";

export interface ReminderSession {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: SessionType;
  title: string | null;
  logged: boolean;
}

export interface PlannedReminder {
  kind: "session_reminder" | "daily_digest";
  dedupeKey: string;
  sessionIds: string[];
}

export function dueReminders(
  athleteId: string,
  mode: ReminderMode,
  sessions: readonly ReminderSession[],
  now: LocalNow,
  delayMinutes: number = REMINDER_DELAY_MINUTES,
): PlannedReminder[] {
  if (mode === "off") return [];
  const waiting = sessions.filter((s) => {
    if (s.logged) return false;
    const since = minutesSinceEnd(s.date, s.endTime, now);
    return since >= delayMinutes && since <= REMINDER_LOOKBACK_MINUTES;
  });

  if (mode === "per_session") {
    return waiting.map((s) => ({ kind: "session_reminder", dedupeKey: `session:${s.id}`, sessionIds: [s.id] }));
  }

  // Daily digest for today: after 8pm, and only once all of today's sessions have finished.
  const todays = sessions.filter((s) => s.date === now.date);
  if (todays.length === 0) return [];
  const lastEnd = todays.reduce((latest, s) => (s.endTime > latest ? s.endTime : latest), "00:00");
  const afterLast = fromMinutes(toMinutes(lastEnd) + delayMinutes); // capped at 23:59
  const sendAt = afterLast > DIGEST_TIME ? afterLast : DIGEST_TIME;
  if (now.time < sendAt) return [];
  const unlogged = todays.filter((s) => !s.logged).sort((a, b) => (a.startTime < b.startTime ? -1 : 1));
  if (unlogged.length === 0) return [];
  return [{ kind: "daily_digest", dedupeKey: `digest:${athleteId}:${now.date}`, sessionIds: unlogged.map((s) => s.id) }];
}
