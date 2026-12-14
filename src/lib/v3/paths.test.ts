import { describe, expect, it } from "vitest";
import { v3PlanPath } from "./paths";

describe("v3PlanPath", () => {
  it("sends athletes to their own plan and coaches to the athlete's page", () => {
    expect(v3PlanPath({ role: "athlete" }, "a1")).toBe("/athlete");
    expect(v3PlanPath({ role: "coach" }, "a1")).toBe("/coach/athletes/a1");
  });

  it("can point at one of the plan's pages", () => {
    expect(v3PlanPath({ role: "athlete" }, "a1", "/pathways")).toBe("/athlete/pathways");
    expect(v3PlanPath({ role: "coach" }, "a1", "/development")).toBe("/coach/athletes/a1/development");
  });
});
