import { describe, expect, it } from "vitest";
import { formatHours, fromMinutes, hasEnded, localNow, minutesSinceEnd, roundToQuarter } from "./time";

describe("schedule clock", () => {
  it("reads the local date and time in the player's own time zone", () => {
    const instant = new Date("2026-11-29T08:05:00Z");
    expect(localNow("Australia/Sydney", instant)).toEqual({ date: "2026-11-29", time: "19:05" }); // AEDT, UTC+11
    expect(localNow("Australia/Perth", instant)).toEqual({ date: "2026-11-29", time: "16:05" }); // UTC+8
    expect(localNow("America/Los_Angeles", instant)).toEqual({ date: "2026-11-29", time: "00:05" });
    expect(localNow("Not/AZone", instant)).toEqual({ date: "2026-11-29", time: "08:05" }); // falls back to UTC
  });

  it("knows when a session has finished", () => {
    const now = { date: "2026-11-29", time: "19:05" };
    expect(hasEnded("2026-11-29", "19:00", now)).toBe(true);
    expect(hasEnded("2026-11-29", "19:05", now)).toBe(true);
    expect(hasEnded("2026-11-29", "19:30", now)).toBe(false);
    expect(hasEnded("2026-11-28", "23:30", now)).toBe(true);
    expect(hasEnded("2026-11-30", "06:00", now)).toBe(false);
  });

  it("counts minutes since a session ended, across midnight", () => {
    expect(minutesSinceEnd("2026-11-29", "18:00", { date: "2026-11-29", time: "19:05" })).toBe(65);
    expect(minutesSinceEnd("2026-11-28", "23:30", { date: "2026-11-29", time: "00:15" })).toBe(45);
    expect(minutesSinceEnd("2026-11-29", "20:00", { date: "2026-11-29", time: "19:00" })).toBe(-60);
  });

  it("rounds and shows hours", () => {
    expect(roundToQuarter(1.3)).toBe(1.25);
    expect(roundToQuarter(0.9)).toBe(1);
    expect(formatHours(1.5)).toBe("1.5 h");
    expect(formatHours(2)).toBe("2 h");
    expect(formatHours(1.25)).toBe("1.25 h");
    expect(formatHours(0.75)).toBe("45 min");
    expect(fromMinutes(7 * 60 + 30)).toBe("07:30");
    expect(fromMinutes(25 * 60)).toBe("23:59");
  });
});
