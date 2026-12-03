/**
 * Removes everything a player has entered – sessions, check-ins, blocks, goals,
 * milestones, profile – but not their account. Children first, so it works
 * whether or not the database applies ON DELETE CASCADE.
 */
import { eq, inArray } from "drizzle-orm";
import { db } from "./index";
import {
  v3Blocks,
  v3Categories,
  v3CheckIns,
  v3CheckInTrends,
  v3Goals,
  v3GoalSteps,
  v3Milestones,
  v3Notifications,
  v3Profiles,
  v3SessionHours,
  v3SessionLogs,
  v3Sessions,
} from "./schema";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function wipeAthletePlan(tx: Tx, userId: string): Promise<void> {
  const sessions = tx.select({ id: v3Sessions.id }).from(v3Sessions).where(eq(v3Sessions.athleteId, userId));
  await tx.delete(v3SessionHours).where(inArray(v3SessionHours.sessionId, sessions));
  await tx.delete(v3SessionLogs).where(inArray(v3SessionLogs.sessionId, sessions));
  await tx.delete(v3Sessions).where(eq(v3Sessions.athleteId, userId));
  await tx.delete(v3Notifications).where(eq(v3Notifications.athleteId, userId));

  const checkIns = tx.select({ id: v3CheckIns.id }).from(v3CheckIns).where(eq(v3CheckIns.athleteId, userId));
  await tx.delete(v3CheckInTrends).where(inArray(v3CheckInTrends.checkInId, checkIns));
  await tx.delete(v3CheckIns).where(eq(v3CheckIns.athleteId, userId));

  const blocks = tx.select({ id: v3Blocks.id }).from(v3Blocks).where(eq(v3Blocks.athleteId, userId));
  await tx.delete(v3Categories).where(inArray(v3Categories.blockId, blocks));
  await tx.delete(v3Blocks).where(eq(v3Blocks.athleteId, userId));

  const goals = tx.select({ id: v3Goals.id }).from(v3Goals).where(eq(v3Goals.athleteId, userId));
  await tx.delete(v3GoalSteps).where(inArray(v3GoalSteps.goalId, goals));
  await tx.delete(v3Goals).where(eq(v3Goals.athleteId, userId));

  await tx.delete(v3Milestones).where(eq(v3Milestones.athleteId, userId));
  await tx.delete(v3Profiles).where(eq(v3Profiles.athleteId, userId));
}
