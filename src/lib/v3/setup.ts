/**
 * The order a plan is set up in, matching the dashboard from top to bottom:
 * Identity → Player Development (a training block) → Pathways (the roadmap)
 * → Action Steps (shown under the roadmap, in Pathways).
 * Each part opens once the one before it is done. Action Steps aren't on the
 * free profile, so they're left out of the guide there.
 */
export interface V3SetupInput {
  profile: { primaryArchetype: string | null; aimTeam: string | null; aimRole: string | null } | null;
  blockCount: number;
  stepCount: number;
  /** False when the player's plan has no action steps (the free profile). */
  includeSteps?: boolean;
}

export type V3SetupStepKey = "identity" | "block" | "roadmap" | "steps";

export interface V3SetupStep {
  key: V3SetupStepKey;
  label: string;
  done: boolean;
}

/** For now the consultant fills these in (Pathways: the roadmap and the action steps); players see them. */
export const V3_CONSULTANT_STEPS: ReadonlySet<V3SetupStepKey> = new Set(["roadmap", "steps"]);

/** Where each part is filled in, after the plan's base path. */
export const V3_SETUP_HREF: Record<V3SetupStepKey, string> = { identity: "/profile", block: "/blocks/new", roadmap: "/roadmap", steps: "/goals" };

export function v3SetupSteps(input: V3SetupInput): V3SetupStep[] {
  const steps: V3SetupStep[] = [
    { key: "identity", label: "Identity", done: Boolean(input.profile?.primaryArchetype) },
    { key: "block", label: "Player Development", done: input.blockCount > 0 },
    { key: "roadmap", label: "Pathways", done: Boolean(input.profile?.aimTeam || input.profile?.aimRole) },
  ];
  if (input.includeSteps !== false) steps.push({ key: "steps", label: "Action Steps", done: input.stepCount > 0 });
  return steps;
}

/** The set-up steps for a loaded plan. */
export function v3PlanSetupSteps(
  plan: { profile: V3SetupInput["profile"]; blocks: readonly unknown[]; goals: Partial<Record<string, { steps: readonly unknown[] } | undefined>> },
  includeSteps = true,
): V3SetupStep[] {
  return v3SetupSteps({
    profile: plan.profile,
    blockCount: plan.blocks.length,
    stepCount: Object.values(plan.goals).reduce((n, g) => n + (g?.steps.length ?? 0), 0),
    includeSteps,
  });
}

/** The first step not done yet, or null once everything is set up. */
export function v3NextSetupStep(steps: readonly V3SetupStep[]): V3SetupStep | null {
  return steps.find((s) => !s.done) ?? null;
}

/**
 * The earlier step that has to be done before `key` can be started, or null if
 * it's open. A part that's already filled in always stays open, so nothing
 * someone has already set up gets locked.
 */
export function v3SetupLock(steps: readonly V3SetupStep[], key: V3SetupStepKey): V3SetupStep | null {
  const i = steps.findIndex((s) => s.key === key);
  if (i < 0 || steps[i].done) return null;
  return steps.slice(0, i).find((s) => !s.done) ?? null;
}

/** "Do Identity first." */
export function v3SetupLockMessage(lock: V3SetupStep): string {
  return `Do ${lock.label} first – the plan is set up in order.`;
}
