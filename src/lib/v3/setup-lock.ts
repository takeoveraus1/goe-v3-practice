import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { athleteProfiles, users, v3Blocks, v3GoalSteps, v3Goals, v3Profiles } from "@/db/schema";
import { v3SetupLock, v3SetupLockMessage, v3SetupSteps, type V3SetupStepKey } from "./setup";
import { coachSetsUpInAnyOrder } from "./setup-order";

/** For server actions: the error to show if `key` can't be started yet because an earlier part isn't done. */
export async function v3SetupBlocked(athleteId: string, key: V3SetupStepKey): Promise<string | null> {
  const [profile, block, step, coach] = await Promise.all([
    db.query.v3Profiles.findFirst({
      columns: { primaryArchetype: true, aimTeam: true, aimRole: true },
      where: eq(v3Profiles.athleteId, athleteId),
    }),
    db.query.v3Blocks.findFirst({ columns: { id: true }, where: eq(v3Blocks.athleteId, athleteId) }),
    db
      .select({ id: v3GoalSteps.id })
      .from(v3GoalSteps)
      .innerJoin(v3Goals, eq(v3GoalSteps.goalId, v3Goals.id))
      .where(eq(v3Goals.athleteId, athleteId))
      .limit(1),
    db
      .select({ email: users.email })
      .from(athleteProfiles)
      .innerJoin(users, eq(athleteProfiles.coachId, users.id))
      .where(eq(athleteProfiles.userId, athleteId))
      .limit(1),
  ]);
  const steps = v3SetupSteps({
    profile: profile ?? null,
    blockCount: block ? 1 : 0,
    stepCount: step.length,
    anyOrder: coachSetsUpInAnyOrder(coach[0]?.email),
  });
  const lock = v3SetupLock(steps, key);
  return lock ? v3SetupLockMessage(lock) : null;
}
