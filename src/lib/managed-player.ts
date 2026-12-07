import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { athleteProfiles } from "@/db/schema";

/** True for a player the consultant added and looks after themselves (no login, no reminders). */
export const isManagedPlayer = cache(async (athleteId: string): Promise<boolean> => {
  const row = await db.query.athleteProfiles.findFirst({ columns: { managed: true }, where: eq(athleteProfiles.userId, athleteId) });
  return Boolean(row?.managed);
});
