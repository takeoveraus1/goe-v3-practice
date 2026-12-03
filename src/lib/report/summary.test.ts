import { describe, expect, it } from "vitest";
import { hoursByWeek, stepProgress, summarizeRatings, summarizeTrends, targetProgress } from "./summary";

describe("end-of-block report sums", () => {
  it("works out which way each focus area went", () => {
    expect(summarizeTrends(["up", "up", "same", "down"])).toEqual({ up: 2, same: 1, down: 1, rated: 4, overall: "up", latest: "down" });
    expect(summarizeTrends(["down", "down", "same", null])).toMatchObject({ overall: "down", latest: "same", rated: 3 });
    expect(summarizeTrends(["up", "down"])).toMatchObject({ overall: "steady" });
    expect(summarizeTrends(["same", "same", "up"])).toMatchObject({ overall: "steady" });
    expect(summarizeTrends(["up", "same"])).toMatchObject({ overall: "up" });
    expect(summarizeTrends([null, null])).toMatchObject({ rated: 0, overall: null, latest: null });
  });

  it("adds up hours per block week", () => {
    const entries = [
      { date: "2026-11-02", hours: 1 }, // week 1 (block starts Mon 2 Nov)
      { date: "2026-11-08", hours: 0.5 }, // still week 1 (Sunday)
      { date: "2026-11-09", hours: 1.5 }, // week 2
      { date: "2026-11-24", hours: 2 }, // week 4
      { date: "2026-11-30", hours: 9 }, // after the block – ignored
      { date: "2026-11-01", hours: 9 }, // before it – ignored
    ];
    expect(hoursByWeek(entries, "2026-11-02", 4)).toEqual([1.5, 1.5, 0, 2]);
  });

  it("averages feeling and confidence, and spots a lift or a dip", () => {
    expect(summarizeRatings([])).toEqual({ count: 0, average: null, direction: null });
    expect(summarizeRatings([{ date: "2026-11-02", value: 4 }])).toEqual({ count: 1, average: 4, direction: null });
    const rising = [3, 3, 4, 5].map((value, i) => ({ date: `2026-11-0${i + 2}`, value }));
    expect(summarizeRatings(rising)).toEqual({ count: 4, average: 3.8, direction: "up" });
    const flat = [4, 3, 3, 4].map((value, i) => ({ date: `2026-11-0${i + 2}`, value }));
    expect(summarizeRatings(flat).direction).toBe("steady");
    // Order is by date, not by how they're passed in.
    expect(summarizeRatings([...rising].reverse()).direction).toBe("up");
  });

  it("counts action steps done", () => {
    expect(stepProgress([{ done: true }, { done: false }, { done: true }])).toEqual({ done: 2, total: 3, fraction: 2 / 3 });
    expect(stepProgress([])).toEqual({ done: 0, total: 0, fraction: 0 });
  });

  it("compares hours with the target", () => {
    expect(targetProgress(0.75, 3)).toEqual({ fraction: 0.25, percent: 25 });
    expect(targetProgress(4.5, 3)).toEqual({ fraction: 1, percent: 150 });
    expect(targetProgress(2, null)).toBeNull();
    expect(targetProgress(2, 0)).toBeNull();
  });
});
