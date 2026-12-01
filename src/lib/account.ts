import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  athleteProfiles,
  users,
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
} from "@/db/schema";

/**
 * Permanently deletes an account and everything that belongs to it, in one
 * transaction. Done table by table (children first) rather than relying on the
 * database's ON DELETE CASCADE, which SQLite only applies when foreign keys are
 * switched on for the connection. A coach's players stay, unlinked from them.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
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
    await tx.delete(athleteProfiles).where(eq(athleteProfiles.userId, userId));

    // Things this person did on other players' plans stay, without their name on them.
    await tx.update(athleteProfiles).set({ coachId: null }).where(eq(athleteProfiles.coachId, userId));
    await tx.update(v3Profiles).set({ updatedBy: null }).where(eq(v3Profiles.updatedBy, userId));
    await tx.update(v3Blocks).set({ createdBy: null }).where(eq(v3Blocks.createdBy, userId));
    await tx.update(v3Sessions).set({ createdBy: null }).where(eq(v3Sessions.createdBy, userId));

    await tx.delete(users).where(eq(users.id, userId));
  });
}
