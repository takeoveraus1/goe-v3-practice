import { describe, expect, it } from "vitest";
import { dueReminders, type ReminderSession } from "./plan";

const s = (id: string, date: string, startTime: string, endTime: string, logged = false): ReminderSession => ({
  id, date, startTime, endTime, type: "workout", title: null, logged,
});

describe("per-session reminders (the default)", () => {
  const today = "2026-11-29";

  it("is due once the end time has passed and the session isn't logged", () => {
    const sessions = [s("a", today, "06:30", "07:30"), s("b", today, "17:00", "19:00"), s("c", today, "20:00", "21:00")];
    const due = dueReminders("p1", "per_session", sessions, { date: today, time: "19:05" });
    expect(due).toEqual([
      { kind: "session_reminder", dedupeKey: "session:a", sessionIds: ["a"] },
      { kind: "session_reminder", dedupeKey: "session:b", sessionIds: ["b"] },
    ]);
  });

  it("skips sessions that are already logged", () => {
    expect(dueReminders("p1", "per_session", [s("a", today, "06:30", "07:30", true)], { date: today, time: "19:00" })).toEqual([]);
  });

  it("leaves sessions alone once they ended more than a day ago", () => {
    const sessions = [s("old", "2026-11-28", "06:30", "07:30"), s("recent", "2026-11-28", "17:00", "19:00")];
    const due = dueReminders("p1", "per_session", sessions, { date: today, time: "08:00" });
    expect(due.map((d) => d.dedupeKey)).toEqual(["session:recent"]);
  });

  it("sends nothing when reminders are off", () => {
    expect(dueReminders("p1", "off", [s("a", today, "06:30", "07:30")], { date: today, time: "19:00" })).toEqual([]);
  });
});

describe("end-of-day digest", () => {
  const today = "2026-11-29";

  it("waits until 8pm, then sends one reminder for all of today's unlogged sessions", () => {
    const sessions = [s("b", today, "17:00", "19:00"), s("a", today, "06:30", "07:30"), s("done", today, "12:00", "13:00", true)];
    expect(dueReminders("p1", "daily_digest", sessions, { date: today, time: "19:59" })).toEqual([]);
    expect(dueReminders("p1", "daily_digest", sessions, { date: today, time: "20:00" })).toEqual([
      { kind: "daily_digest", dedupeKey: "digest:p1:2026-11-29", sessionIds: ["a", "b"] },
    ]);
  });

  it("waits for the day's last session when it ends after 8pm", () => {
    const sessions = [s("late", today, "19:30", "21:15")];
    expect(dueReminders("p1", "daily_digest", sessions, { date: today, time: "20:30" })).toEqual([]);
    expect(dueReminders("p1", "daily_digest", sessions, { date: today, time: "21:15" })).toHaveLength(1);
  });

  it("sends nothing when everything is logged or there were no sessions today", () => {
    expect(dueReminders("p1", "daily_digest", [s("a", today, "06:30", "07:30", true)], { date: today, time: "21:00" })).toEqual([]);
    expect(dueReminders("p1", "daily_digest", [s("y", "2026-11-28", "06:30", "07:30")], { date: today, time: "21:00" })).toEqual([]);
  });
});
