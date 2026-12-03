import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { athleteProfiles, users, v3Blocks, v3Profiles, v3Sessions } from "@/db/schema";
import { wipeAthletePlan } from "@/db/wipe-athlete";

/**
 * Permanently deletes an account and everything that belongs to it, in one
 * transaction. Done table by table (children first) rather than relying on the
 * database's ON DELETE CASCADE, which SQLite only applies when foreign keys are
 * switched on for the connection. A coach's players stay, unlinked from them.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await wipeAthletePlan(tx, userId);
    await tx.delete(athleteProfiles).where(eq(athleteProfiles.userId, userId));

    // Things this person did on other players' plans stay, without their name on them.
    await tx.update(athleteProfiles).set({ coachId: null }).where(eq(athleteProfiles.coachId, userId));
    await tx.update(v3Profiles).set({ updatedBy: null }).where(eq(v3Profiles.updatedBy, userId));
    await tx.update(v3Blocks).set({ createdBy: null }).where(eq(v3Blocks.createdBy, userId));
    await tx.update(v3Sessions).set({ createdBy: null }).where(eq(v3Sessions.createdBy, userId));

    await tx.delete(users).where(eq(users.id, userId));
  });
}
