import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { playerDetails } from "@/db/schema";
import { EMPTY_DETAILS, type PlayerDetailsValues } from "./player-details";

/** A player's About me details, or null if they haven't added any yet. */
export const getPlayerDetails = cache(async (athleteId: string): Promise<PlayerDetailsValues | null> => {
  const row = await db.query.playerDetails.findFirst({ where: eq(playerDetails.athleteId, athleteId) });
  if (!row) return null;
  const values = { ...EMPTY_DETAILS };
  for (const key of Object.keys(EMPTY_DETAILS) as (keyof PlayerDetailsValues)[]) (values as Record<string, unknown>)[key] = row[key];
  return values;
});
