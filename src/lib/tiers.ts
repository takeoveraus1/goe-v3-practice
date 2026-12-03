import "server-only";
import { eq } from "drizzle-orm";
import { FEATURES, hasFeature, type Feature, type Tier } from "@/config/tiers";
import { db } from "@/db";
import { athleteProfiles } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/dal";

/** A player's subscription tier. No profile row (shouldn't happen) = the free profile. */
export async function getAthleteTier(athleteId: string): Promise<Tier> {
  const row = await db.query.athleteProfiles.findFirst({ columns: { tier: true }, where: eq(athleteProfiles.userId, athleteId) });
  return row?.tier ?? "free";
}

export async function athleteHasFeature(athleteId: string, feature: Feature): Promise<boolean> {
  return hasFeature(await getAthleteTier(athleteId), feature);
}

/**
 * What the person looking at a player's things may open. Coaches see everything
 * for players on their roster ("your consultant can still see and direct your work");
 * players get what their tier includes.
 */
export async function viewerFeatures(viewer: Pick<SessionUser, "role">, athleteId: string): Promise<ReadonlySet<Feature>> {
  if (viewer.role === "coach") return new Set(FEATURES);
  const tier = await getAthleteTier(athleteId);
  return new Set(FEATURES.filter((f) => hasFeature(tier, f)));
}

/** For server actions a player runs on their own things: the error to show if their plan doesn't include `feature`. */
export async function featureBlocked(actor: Pick<SessionUser, "role">, athleteId: string, feature: Feature): Promise<string | null> {
  if (actor.role === "coach") return null;
  return (await athleteHasFeature(athleteId, feature)) ? null : "That isn't part of your plan. Ask us about changing your plan.";
}
