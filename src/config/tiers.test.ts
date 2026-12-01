import { describe, expect, it } from "vitest";
import { FEATURES, TIERS, TIER_META, formatPrice, hasFeature, isTier, tierLabel, tiersWith } from "./tiers";

describe("service tiers", () => {
  it("matches the agreed tiers and prices", () => {
    expect(TIERS).toEqual(["free", "self_directed", "goe_directed"]);
    expect(formatPrice("free")).toBe("Free");
    expect(formatPrice("self_directed")).toBe("$9.99 / week");
    expect(formatPrice("goe_directed")).toBe("$79.99 / week");
    expect(tierLabel("goe_directed")).toBe("Tier 2 · GOE Directed");
    expect(TIER_META.goe_directed.name).toBe("GOE Directed");
  });

  it("gives the free profile none of the paid features", () => {
    for (const f of FEATURES) expect(hasFeature("free", f), f).toBe(false);
  });

  it("gives both paid tiers the schedule, reminders, check-ins and reports", () => {
    for (const tier of ["self_directed", "goe_directed"] as const) {
      for (const f of FEATURES) expect(hasFeature(tier, f), `${tier} ${f}`).toBe(true);
    }
    expect(tiersWith("reports")).toEqual(["self_directed", "goe_directed"]);
  });

  it("only accepts real tier names", () => {
    expect(isTier("goe_directed")).toBe(true);
    expect(isTier("consultancy")).toBe(false);
    expect(isTier(undefined)).toBe(false);
  });
});
