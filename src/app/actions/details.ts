"use server";

/**
 * A player's basic details ("About me"). Players fill these in themselves after
 * signing up; a consultant fills them in for the players they manage.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { playerDetails } from "@/db/schema";
import { authorizeAthleteAccess, getCurrentUser } from "@/lib/auth/dal";
import type { FormState } from "@/lib/form-state";
import { isManagedPlayer } from "@/lib/managed-player";
import { parseDetailsForm } from "@/lib/player-details";
import { today } from "@/lib/today";

export async function savePlayerDetails(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const athleteId = user.role === "athlete" ? user.id : String(formData.get("athleteId") ?? "");
  // A player's details are theirs; a consultant only fills them in for players they manage.
  if (user.role === "coach" && !((await authorizeAthleteAccess(athleteId)) && (await isManagedPlayer(athleteId)))) {
    return { error: "You can't change this player's details." };
  }

  // Players have to fill in their own details in full; a consultant can leave gaps for a player they manage.
  const result = parseDetailsForm(formData, await today(), { required: user.role === "athlete" });
  if (!result.ok) return { error: "Please fix the highlighted fields.", fieldErrors: result.fieldErrors };

  const values = { ...result.values, updatedAt: Date.now(), updatedBy: user.id };
  await db.insert(playerDetails).values({ athleteId, ...values }).onConflictDoUpdate({ target: playerDetails.athleteId, set: values });

  revalidatePath("/", "layout");
  if (user.role === "coach") redirect(`/coach/athletes/${athleteId}/about?saved=details`);
  // Straight after signing up, carry on to the dashboard.
  redirect(formData.get("welcome") === "1" ? "/athlete?saved=details" : "/athlete/about?saved=details");
}
