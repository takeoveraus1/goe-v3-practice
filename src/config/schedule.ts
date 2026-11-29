import type { NotificationChannelName, SessionType } from "@/db/schema";

/** The three session types from the coach's brief. */
export const SESSION_TYPE_META: Record<SessionType, { label: string; tone: "accent" | "good" | "warn" }> = {
  workout: { label: "Workout", tone: "accent" },
  training: { label: "Training", tone: "good" },
  game: { label: "Game", tone: "warn" },
};

/** How far ahead a session can be repeated weekly. */
export const MAX_REPEAT_WEEKS = 8;

/** Most hours that can be logged against one focus area in one session. */
export const MAX_HOURS_PER_AREA = 12;

export const FEELING_LABELS = ["Rough", "Not great", "OK", "Good", "Great"] as const;
export const CONFIDENCE_LABELS = ["Very low", "Low", "Steady", "High", "Very high"] as const;

/** Reminders go out this many minutes after a session's end time (if it isn't logged by then). */
export const REMINDER_DELAY_MINUTES = 15;

export const REMINDER_MODES = ["per_session", "daily_digest"] as const;
export type ReminderMode = (typeof REMINDER_MODES)[number];

/**
 * How every player is reminded. Players can't change or turn this off – it's
 * one setting for the whole app (later it could depend on the subscription tier).
 *   mode: "per_session" – one reminder per unlogged session, 15 minutes after it ends
 *         "daily_digest" – one summary at 8pm (or 15 minutes after the last session)
 *   channels: every player gets each of these. Texts go to the mobile number on
 *         their account (required for players).
 */
export const REMINDER_POLICY: { mode: ReminderMode; channels: readonly NotificationChannelName[] } = {
  mode: "per_session",
  channels: ["email", "sms"],
};

export const NOTES_PROMPT = "Don't be afraid to add more. It all goes into your end-of-block report.";
