import { describe, expect, it } from "vitest";
import { v3NextSetupStep, v3SetupLock, v3SetupSteps } from "./setup";

describe("plan set-up order", () => {
  it("goes Identity, Player Development, Pathways, Action Steps", () => {
    const steps = v3SetupSteps({ profile: null, blockCount: 0, stepCount: 0 });
    expect(steps.map((s) => s.label)).toEqual(["Identity", "Player Development", "Pathways", "Action Steps"]);
    expect(steps.every((s) => !s.done)).toBe(true);
    expect(v3NextSetupStep(steps)?.key).toBe("identity");
  });

  it("marks each part done as it's filled in, and points at the next one", () => {
    const steps = v3SetupSteps({ profile: { primaryArchetype: "combo_guard", aimTeam: null, aimRole: null }, blockCount: 1, stepCount: 0 });
    expect(steps.map((s) => s.done)).toEqual([true, true, false, false]);
    expect(v3NextSetupStep(steps)?.key).toBe("roadmap");
  });

  it("counts the roadmap as set once either the team or the role is there", () => {
    const steps = v3SetupSteps({ profile: { primaryArchetype: null, aimTeam: null, aimRole: "Starting point guard" }, blockCount: 0, stepCount: 0 });
    expect(steps.find((s) => s.key === "roadmap")?.done).toBe(true);
  });

  it("has nothing left once all four are done", () => {
    const steps = v3SetupSteps({ profile: { primaryArchetype: "slasher", aimTeam: "Sydney Kings", aimRole: null }, blockCount: 2, stepCount: 3 });
    expect(v3NextSetupStep(steps)).toBeNull();
  });

  it("leaves Action Steps out for a plan without them (the free profile)", () => {
    const steps = v3SetupSteps({ profile: { primaryArchetype: "slasher", aimTeam: "Sydney Kings", aimRole: null }, blockCount: 1, stepCount: 0, includeSteps: false });
    expect(steps.map((s) => s.key)).toEqual(["identity", "block", "roadmap"]);
    expect(v3NextSetupStep(steps)).toBeNull();
  });

  it("opens each part only once the one before it is done", () => {
    const fresh = v3SetupSteps({ profile: null, blockCount: 0, stepCount: 0 });
    expect(v3SetupLock(fresh, "identity")).toBeNull();
    expect(v3SetupLock(fresh, "block")?.key).toBe("identity");
    expect(v3SetupLock(fresh, "roadmap")?.key).toBe("identity");
    expect(v3SetupLock(fresh, "steps")?.key).toBe("identity");

    const withIdentity = v3SetupSteps({ profile: { primaryArchetype: "slasher", aimTeam: null, aimRole: null }, blockCount: 0, stepCount: 0 });
    expect(v3SetupLock(withIdentity, "block")).toBeNull();
    expect(v3SetupLock(withIdentity, "roadmap")?.key).toBe("block");
    expect(v3SetupLock(withIdentity, "steps")?.key).toBe("block");

    const withBlock = v3SetupSteps({ profile: { primaryArchetype: "slasher", aimTeam: null, aimRole: null }, blockCount: 1, stepCount: 0 });
    expect(v3SetupLock(withBlock, "roadmap")).toBeNull();
    expect(v3SetupLock(withBlock, "steps")?.key).toBe("roadmap");
  });

  it("never locks a part that's already filled in", () => {
    // e.g. an older plan with a roadmap but no archetype yet.
    const steps = v3SetupSteps({ profile: { primaryArchetype: null, aimTeam: "Sydney Kings", aimRole: null }, blockCount: 0, stepCount: 2 });
    expect(v3SetupLock(steps, "roadmap")).toBeNull();
    expect(v3SetupLock(steps, "steps")).toBeNull();
    expect(v3SetupLock(steps, "block")?.key).toBe("identity");
  });

  it("has no locks when the player's consultant sets plans up in any order", () => {
    const fresh = v3SetupSteps({ profile: null, blockCount: 0, stepCount: 0, anyOrder: true });
    for (const key of ["identity", "block", "roadmap", "steps"] as const) expect(v3SetupLock(fresh, key)).toBeNull();
    // The guide still suggests where to start.
    expect(v3NextSetupStep(fresh)?.key).toBe("identity");
  });
});
