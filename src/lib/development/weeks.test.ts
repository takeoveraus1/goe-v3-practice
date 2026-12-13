import { describe, expect, it } from "vitest";
import { blockWeeks, openWeekNumber, weekHeading } from "./weeks";

const block = { startDate: "2026-11-23", endDate: "2026-12-20" }; // four weeks, Monday to Sunday
const sessions = [
  { id: "a", date: "2026-11-23" },
  { id: "b", date: "2026-11-29" },
  { id: "c", date: "2026-12-07" },
  { id: "d", date: "2026-12-25" }, // after the block
];

describe("Player Development weeks", () => {
  it("splits a block into Monday-to-Sunday weeks with their sessions", () => {
    const weeks = blockWeeks(block, sessions, "2026-12-09");
    expect(weeks.map((w) => [w.number, w.start, w.end])).toEqual([
      [1, "2026-11-23", "2026-11-29"],
      [2, "2026-11-30", "2026-12-06"],
      [3, "2026-12-07", "2026-12-13"],
      [4, "2026-12-14", "2026-12-20"],
    ]);
    expect(weeks.map((w) => w.sessions.map((s) => s.id))).toEqual([["a", "b"], [], ["c"], []]);
    expect(weeks.map((w) => w.phase)).toEqual(["past", "past", "current", "upcoming"]);
  });

  it("opens this week, or the next one coming up, or the last", () => {
    expect(openWeekNumber(blockWeeks(block, [], "2026-12-09"))).toBe(3);
    expect(openWeekNumber(blockWeeks(block, [], "2026-11-01"))).toBe(1);
    expect(openWeekNumber(blockWeeks(block, [], "2027-01-10"))).toBe(4);
    expect(openWeekNumber([])).toBeNull();
  });

  it("says when each week begins and ends", () => {
    expect(weekHeading({ start: "2026-11-23", end: "2026-11-29" })).toBe("Week beginning Mon, 23 Nov – Week ending Sun, 29 Nov");
  });
});
