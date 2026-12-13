import { describe, expect, it, vi } from "vitest";
import type { BlockReport } from "./data";

vi.mock("server-only", () => ({}));

const { pdfText, renderReportPdf } = await import("./pdf");

const report: BlockReport = {
  generatedOn: "2026-11-30",
  athlete: { id: "a1", name: "Jordan Ellis" },
  coachName: "GOE Consultant",
  aim: { team: "A US college program", role: "Starting point guard", year: 2029 },
  block: { id: "b1", name: "Pre-season: run the team", startDate: "2026-11-02", endDate: "2026-11-29", totalWeeks: 4, phase: "past", currentWeek: null },
  focusAreas: [
    {
      id: "c1",
      name: "Ball security under pressure",
      detail: null,
      weekly: [
        { week: 1, trend: "up", note: null, hours: 3 },
        { week: 2, trend: "up", note: null, hours: 2.5 },
        { week: 3, trend: "same", note: null, hours: 0 },
        { week: 4, trend: null, note: null, hours: 1 },
      ],
      trends: { up: 2, same: 1, down: 0, rated: 3, overall: "up", latest: "same" },
      totalHours: 6.5,
      targetHours: 6,
    },
  ],
  sessions: { planned: 12, done: 9, skipped: 1, notLogged: 1, upcoming: 1, totalHours: 11.5, doneByType: { workout: 4, training: 4, game: 1 } },
  roadmap: [
    { date: "2026-11-10", title: "Club trials", detail: null, pressing: false, past: true },
    { date: "2027-04-01", title: "NBL1 East – round 1", detail: "Aiming to start in the rotation", pressing: true, past: false },
  ],
  goals: [
    {
      horizonName: "Most pressing",
      title: "Earn a starting spot by round 1",
      detail: "Take care of the ball and talk.",
      targetDate: "2027-04-01",
      steps: [
        { text: "Zero turnovers against the press", done: true, doneInBlock: true, dueDate: "2026-11-20" },
        { text: "Call every screen in a game", done: false, doneInBlock: false, dueDate: null },
      ],
      progress: { done: 1, total: 2, fraction: 0.5 },
      doneInBlock: 1,
    },
  ],
  checkIns: [{ week: 2, date: "2026-11-15", notes: "Best week of the block – coach said my voice was the difference.", coachFeedback: "Keep it up.", areaNotes: [{ area: "Ball security under pressure", trend: "up", note: "No turnovers" }] }],
  journal: [
    { id: "s1", date: "2026-11-18", name: "Shooting – 5-spot test", type: "workout", completed: true, hours: 0.75, howItWent: "58/100 💪", feeling: 4, confidence: 4, notes: "Feet set before the catch." },
    { id: "s2", date: "2026-11-19", name: "Physio", type: "workout", completed: false, hours: 0, howItWent: "Exam the next morning.", feeling: null, confidence: null, notes: null },
  ],
  feeling: { count: 8, average: 3.8, direction: "up" },
  confidence: { count: 8, average: 3.6, direction: "steady" },
};

describe("end-of-block report PDF", () => {
  it("keeps text the built-in PDF font can show", () => {
    expect(pdfText("Café – “quoted” … done")).toBe("Café – “quoted” … done");
    expect(pdfText("58/100 💪 ✓")).toBe("58/100  ");
    expect(pdfText("Zoë → Łukasz")).toBe("Zoë -> ukasz");
  });

  it("renders a real PDF", async () => {
    const pdf = await renderReportPdf(report);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  }, 30_000);

  it("copes with an empty block", async () => {
    const empty: BlockReport = {
      ...report,
      aim: null,
      focusAreas: [],
      roadmap: [],
      goals: [],
      checkIns: [],
      journal: [],
      feeling: { count: 0, average: null, direction: null },
      confidence: { count: 0, average: null, direction: null },
    };
    const pdf = await renderReportPdf(empty);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  }, 30_000);
});
