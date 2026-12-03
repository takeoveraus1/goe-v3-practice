import { describe, expect, it } from "vitest";
import { endOfBlockCall } from "./calls";

const block = (id: string, startDate: string, endDate: string) => ({ id, name: id, startDate, endDate });

describe("end-of-block call with the consultant", () => {
  const today = "2026-12-01";

  it("flags the call a week before the block ends", () => {
    expect(endOfBlockCall([block("a", "2026-11-10", "2026-12-08")], today)).toMatchObject({ phase: "soon", daysToGo: 7 });
    expect(endOfBlockCall([block("a", "2026-11-10", "2026-12-09")], today)).toBeNull();
    expect(endOfBlockCall([block("a", "2026-11-04", "2026-12-01")], today)).toMatchObject({ phase: "soon", daysToGo: 0 });
  });

  it("says it's due for two weeks after the block finishes", () => {
    expect(endOfBlockCall([block("a", "2026-11-03", "2026-11-30")], today)).toMatchObject({ phase: "due", daysAgo: 1 });
    expect(endOfBlockCall([block("a", "2026-10-20", "2026-11-17")], today)).toMatchObject({ phase: "due", daysAgo: 14 });
    expect(endOfBlockCall([block("a", "2026-10-19", "2026-11-16")], today)).toBeNull();
  });

  it("puts a finished block's call ahead of the next one ending, and ignores blocks that haven't started", () => {
    const blocks = [block("old", "2026-11-03", "2026-11-28"), block("now", "2026-11-29", "2026-12-05"), block("next", "2026-12-06", "2026-12-07")];
    expect(endOfBlockCall(blocks, today)).toMatchObject({ phase: "due", block: { id: "old" } });
    expect(endOfBlockCall([block("next", "2026-12-02", "2026-12-07")], today)).toBeNull();
  });
});
