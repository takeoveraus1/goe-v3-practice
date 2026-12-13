import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { athleteProfiles, playerContacts, playerDetails, playerFiles, playerPhotos, users, v3Blocks, v3Profiles, v3Sessions } from "@/db/schema";
import { wipeAthletePlan, type Tx } from "@/db/wipe-athlete";

/**
 * Permanently deletes an account and everything that belongs to it, in one
 * transaction. Done table by table (children first) rather than relying on the
 * database's ON DELETE CASCADE, which SQLite only applies when foreign keys are
 * switched on for the connection. A coach's players stay, unlinked from them –
 * except the players the coach added and managed themselves, who have no login
 * of their own and go with the coach's account.
 */
export async function deleteAccount(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const managed = await tx.query.athleteProfiles.findMany({
      columns: { userId: true },
      where: and(eq(athleteProfiles.coachId, userId), eq(athleteProfiles.managed, true)),
    });
    for (const player of managed) await deleteOne(tx, player.userId);
    await deleteOne(tx, userId);
  });
}

async function deleteOne(tx: Tx, userId: string): Promise<void> {
  await wipeAthletePlan(tx, userId);
  await tx.delete(playerContacts).where(eq(playerContacts.athleteId, userId));
  await tx.delete(playerFiles).where(eq(playerFiles.athleteId, userId));
  await tx.delete(playerDetails).where(eq(playerDetails.athleteId, userId));
  await tx.delete(playerPhotos).where(eq(playerPhotos.athleteId, userId));
  await tx.delete(athleteProfiles).where(eq(athleteProfiles.userId, userId));

  // Things this person did on other players' plans stay, without their name on them.
  await tx.update(athleteProfiles).set({ coachId: null }).where(eq(athleteProfiles.coachId, userId));
  await tx.update(v3Profiles).set({ updatedBy: null }).where(eq(v3Profiles.updatedBy, userId));
  await tx.update(v3Blocks).set({ createdBy: null }).where(eq(v3Blocks.createdBy, userId));
  await tx.update(v3Sessions).set({ createdBy: null }).where(eq(v3Sessions.createdBy, userId));
  await tx.update(playerDetails).set({ updatedBy: null }).where(eq(playerDetails.updatedBy, userId));
  await tx.update(playerFiles).set({ uploadedBy: null }).where(eq(playerFiles.uploadedBy, userId));
  await tx.update(playerPhotos).set({ updatedBy: null }).where(eq(playerPhotos.updatedBy, userId));
  await tx.update(playerContacts).set({ createdBy: null }).where(eq(playerContacts.createdBy, userId));
  await tx.update(playerContacts).set({ updatedBy: null }).where(eq(playerContacts.updatedBy, userId));

  await tx.delete(users).where(eq(users.id, userId));
}
