"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { TIER_META, isTier } from "@/config/tiers";
import { db } from "@/db";
import { athleteProfiles } from "@/db/schema";
import { requireCoach } from "@/lib/auth/dal";
import type { FormState } from "@/lib/form-state";

/** A coach moves a player on their roster to another plan. Takes effect straight away. */
export async function setAthleteTier(_prev: FormState, formData: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const athleteId = String(formData.get("athleteId") ?? "");
  const tier = formData.get("tier");
  if (!isTier(tier)) return { error: "Choose a plan." };
  const updated = await db
    .update(athleteProfiles)
    .set({ tier })
    .where(and(eq(athleteProfiles.userId, athleteId), eq(athleteProfiles.coachId, coach.id)))
    .returning({ userId: athleteProfiles.userId });
  if (!updated.length) return { error: "That player isn't on your roster." };
  revalidatePath("/", "layout");
  return { success: `Plan changed to ${TIER_META[tier].name}.` };
}
