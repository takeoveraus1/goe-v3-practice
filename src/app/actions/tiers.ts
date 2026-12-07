"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { TIER_META, isTier } from "@/config/tiers";
import { db } from "@/db";
import { athleteProfiles } from "@/db/schema";
import { requireCoach } from "@/lib/auth/dal";
import type { FormState } from "@/lib/form-state";

/** A coach moves a player on their roster to another plan. Takes effect straight away. Not for players they manage. */
export async function setAthleteTier(_prev: FormState, formData: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const athleteId = String(formData.get("athleteId") ?? "");
  const tier = formData.get("tier");
  if (!isTier(tier)) return { error: "Choose a plan." };
  const onRoster = and(eq(athleteProfiles.userId, athleteId), eq(athleteProfiles.coachId, coach.id));
  const profile = await db.query.athleteProfiles.findFirst({ columns: { managed: true }, where: onRoster });
  if (!profile) return { error: "That player isn't on your roster." };
  // Players the consultant manages always have full access – there's no plan to change.
  if (profile.managed) return { error: "Players you manage always have full access." };
  await db.update(athleteProfiles).set({ tier }).where(onRoster);
  revalidatePath("/", "layout");
  return { success: `Plan changed to ${TIER_META[tier].name}.` };
}
