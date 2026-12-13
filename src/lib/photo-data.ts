import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { playerPhotos } from "@/db/schema";
import { photoUrl } from "./photos";

/** The address of a player's photo, or null if they haven't added one. */
export const getPhotoUrl = cache(async (athleteId: string): Promise<string | null> => {
  const row = await db.query.playerPhotos.findFirst({ columns: { updatedAt: true }, where: eq(playerPhotos.athleteId, athleteId) });
  return row ? photoUrl(athleteId, row.updatedAt) : null;
});
