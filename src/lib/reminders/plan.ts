/**
 * Which post-session reminders are due right now. Pure: no database, no clock
 * of its own – the caller passes "now" – so every rule here is unit-tested.
 *
 *   per_session (default): once a session's end time has passed and it isn't
 *     logged yet, one reminder for that session.
 *   daily_digest: one reminder per day covering that day's unlogged sessions,
 *     sent at 8pm local time, or after the day's last session ends if later.
 *   off: nothing.
 *
 * Everything is in the player's own time zone. Sessions that ended more than a
 * day ago are left alone, so a late or first run never sends a pile of old
 * reminders. The dedupe key stops the same reminder going out twice.
 */
import type { ReminderMode, SessionType } from "@/db/schema";
import { hasEnded, minutesSinceEnd, type LocalNow } from "@/lib/schedule/time";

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

export function dueReminders(athleteId: string, mode: ReminderMode, sessions: readonly ReminderSession[], now: LocalNow): PlannedReminder[] {
  if (mode === "off") return [];
  const waiting = sessions.filter((s) => !s.logged && hasEnded(s.date, s.endTime, now) && minutesSinceEnd(s.date, s.endTime, now) <= REMINDER_LOOKBACK_MINUTES);

  if (mode === "per_session") {
    return waiting.map((s) => ({ kind: "session_reminder", dedupeKey: `session:${s.id}`, sessionIds: [s.id] }));
  }

  // Daily digest for today: after 8pm, and only once all of today's sessions have finished.
  const todays = sessions.filter((s) => s.date === now.date);
  if (todays.length === 0) return [];
  const lastEnd = todays.reduce((latest, s) => (s.endTime > latest ? s.endTime : latest), "00:00");
  const sendAt = lastEnd > DIGEST_TIME ? lastEnd : DIGEST_TIME;
  if (now.time < sendAt) return [];
  const unlogged = todays.filter((s) => !s.logged).sort((a, b) => (a.startTime < b.startTime ? -1 : 1));
  if (unlogged.length === 0) return [];
  return [{ kind: "daily_digest", dedupeKey: `digest:${athleteId}:${now.date}`, sessionIds: unlogged.map((s) => s.id) }];
}
