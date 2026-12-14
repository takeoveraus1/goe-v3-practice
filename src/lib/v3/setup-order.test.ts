import { afterEach, describe, expect, it, vi } from "vitest";
import { coachSetsUpInAnyOrder } from "./setup-order";

describe("consultants whose players set up in any order", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is nobody unless the setting lists them", () => {
    vi.stubEnv("SETUP_ANY_ORDER_COACHES", "");
    expect(coachSetsUpInAnyOrder("coach@goe.test")).toBe(false);
    expect(coachSetsUpInAnyOrder(null)).toBe(false);
  });

  it("matches the listed emails only, ignoring case and spaces", () => {
    vi.stubEnv("SETUP_ANY_ORDER_COACHES", " First@Example.com ,second@example.com");
    expect(coachSetsUpInAnyOrder("first@example.com")).toBe(true);
    expect(coachSetsUpInAnyOrder("SECOND@example.com")).toBe(true);
    expect(coachSetsUpInAnyOrder("coach@goe.test")).toBe(false);
    expect(coachSetsUpInAnyOrder(undefined)).toBe(false);
  });
});
