/**
 * The words in a reminder. Friendly and personal, per the coach's brief:
 *
 *   "Hey {first_name}, hope your {session/game} went well today! Don't forget to
 *    log how many hours you spent on {category} in this training block, and add
 *    anything else worth noting."
 */
import type { SessionType } from "@/db/schema";
import { formatTime } from "@/lib/dates";

const NOUN: Record<SessionType, string> = { workout: "workout", training: "training session", game: "game" };

export interface MessageSession {
  date: string;
  startTime: string;
  type: SessionType;
  title: string | null;
  /** Names of the focus areas planned for it (or, if none, the block's focus areas). */
  categoryNames: string[];
}

export interface ReminderMessage {
  subject: string;
  text: string;
}

/** "a", "a and b", "a, b and c" */
export function joinNames(names: readonly string[]): string {
  const list = [...new Set(names.filter(Boolean))];
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

function whenWord(date: string, today: string): string {
  if (date === today) return "today";
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000);
  if (diff === 1) return "yesterday";
  return `on ${new Intl.DateTimeFormat("en-AU", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))}`;
}

function sessionLabel(s: MessageSession): string {
  return s.title ? `${NOUN[s.type]} (${s.title})` : NOUN[s.type];
}

function hoursLine(categoryNames: string[]): string {
  const names = joinNames(categoryNames);
  return names
    ? `Don't forget to log how many hours you spent on ${names} in this training block, and add anything else worth noting.`
    : "Don't forget to log how many hours you spent on each of your focus areas, and add anything else worth noting.";
}

/** One session has finished and isn't logged yet. */
export function sessionReminder(firstName: string, session: MessageSession, today: string): ReminderMessage {
  const when = whenWord(session.date, today);
  return {
    subject: `How did your ${NOUN[session.type]} go, ${firstName}?`,
    text: `Hey ${firstName}, hope your ${sessionLabel(session)} went well ${when}! ${hoursLine(session.categoryNames)}`,
  };
}

/** End-of-day summary of today's unlogged sessions. */
export function dailyDigest(firstName: string, sessions: readonly MessageSession[], today: string): ReminderMessage {
  if (sessions.length === 1) {
    const one = sessionReminder(firstName, sessions[0], today);
    return { subject: `Time to log today's ${NOUN[sessions[0].type]}, ${firstName}`, text: one.text };
  }
  const list = joinNames(sessions.map((s) => `your ${sessionLabel(s)} at ${formatTime(s.startTime)}`));
  const categories = sessions.flatMap((s) => s.categoryNames);
  return {
    subject: `Time to log today's ${sessions.length} sessions, ${firstName}`,
    text: `Hey ${firstName}, hope your sessions went well today! You've got ${sessions.length} to log: ${list}. ${hoursLine(categories)}`,
  };
}
