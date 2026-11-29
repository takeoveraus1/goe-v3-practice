import type { ReminderMode, SessionType } from "@/db/schema";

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

export const REMINDER_MODE_META: Record<ReminderMode, { label: string; description: string }> = {
  per_session: { label: "After each session", description: "A reminder as soon as each session's end time passes." },
  daily_digest: { label: "One summary at the end of the day", description: "A single reminder at 8pm (or after your last session) listing anything not logged yet." },
  off: { label: "Off", description: "No reminder emails." },
};

export const NOTES_PROMPT = "Don't be afraid to add more. It all goes into your end-of-block report.";
