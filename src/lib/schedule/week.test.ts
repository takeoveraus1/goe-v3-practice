import { describe, expect, it } from "vitest";
import { sessionLengthHours, sessionStatus, suggestedHours, weekFromParam, weekLabel } from "./week";

describe("this week helpers", () => {
  const now = { date: "2026-11-29", time: "19:05" };

  it("works out each session's status", () => {
    expect(sessionStatus({ date: "2026-11-29", endTime: "18:00", log: null }, now)).toBe("to_log");
    expect(sessionStatus({ date: "2026-11-29", endTime: "20:00", log: null }, now)).toBe("planned");
    expect(sessionStatus({ date: "2026-11-30", endTime: "07:00", log: null }, now)).toBe("planned");
    expect(sessionStatus({ date: "2026-11-28", endTime: "07:00", log: { completed: true } }, now)).toBe("logged");
    expect(sessionStatus({ date: "2026-11-28", endTime: "07:00", log: { completed: false } }, now)).toBe("skipped");
  });

  it("reads the week from the URL, falling back to this week", () => {
    expect(weekFromParam("2026-12-03", "2026-11-29")).toBe("2026-11-30");
    expect(weekFromParam(undefined, "2026-11-29")).toBe("2026-11-23");
    expect(weekFromParam("nonsense", "2026-11-29")).toBe("2026-11-23");
    expect(weekFromParam(["2026-12-03"], "2026-11-29")).toBe("2026-11-23");
  });

  it("labels a week", () => {
    expect(weekLabel("2026-11-23", "2026-11-29")).toBe("23–29 Nov");
    expect(weekLabel("2026-12-28", "2027-01-03")).toBe("28 Dec – 3 Jan");
  });

  it("pre-fills hours only when it's obvious", () => {
    const session = { startTime: "17:00", endTime: "18:30", plannedCategoryIds: ["a"] };
    expect(sessionLengthHours("17:00", "18:30")).toBe(1.5);
    expect(suggestedHours(session, ["a", "b"], null)).toEqual({ a: 1.5, b: 0 });
    expect(suggestedHours({ ...session, plannedCategoryIds: ["a", "b"] }, ["a", "b"], null)).toEqual({ a: 0, b: 0 });
    expect(suggestedHours({ ...session, plannedCategoryIds: [] }, ["only"], null)).toEqual({ only: 1.5 });
    expect(suggestedHours({ ...session, plannedCategoryIds: [] }, ["a", "b"], null)).toEqual({ a: 0, b: 0 });
    // What's already logged always wins.
    expect(suggestedHours(session, ["a", "b"], [{ categoryId: "b", hours: 0.75 }])).toEqual({ a: 0, b: 0.75 });
  });
});
