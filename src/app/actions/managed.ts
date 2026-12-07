"use server";

/**
 * Players a consultant adds and looks after themselves: just a name and a plan,
 * no email, no login. The consultant fills in everything for them.
 */
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isTier } from "@/config/tiers";
import { db } from "@/db";
import { athleteProfiles, users } from "@/db/schema";
import { deleteAccount } from "@/lib/account";
import { requireCoach } from "@/lib/auth/dal";
import { hashPassword } from "@/lib/auth/password";
import { invalid, type FormState } from "@/lib/form-state";
import { managedEmail } from "@/lib/managed";

const addSchema = z.object({
  name: z.string().trim().min(2, "Enter the player's full name.").max(80, "Keep the name under 80 characters."),
  tier: z.string().refine(isTier, "Choose a plan."),
});

export async function addManagedPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const parsed = addSchema.safeParse({ name: formData.get("name") ?? "", tier: formData.get("tier") ?? "" });
  if (!parsed.success) return invalid(parsed.error);
  const tier = parsed.data.tier;
  if (!isTier(tier)) return { error: "Choose a plan." };

  const userId = crypto.randomUUID();
  // Nobody knows this password, so nobody can log in as a managed player.
  const passwordHash = await hashPassword(randomBytes(32).toString("hex"));
  await db.transaction(async (tx) => {
    await tx.insert(users).values({ id: userId, name: parsed.data.name, email: managedEmail(userId), passwordHash, role: "athlete" });
    await tx.insert(athleteProfiles).values({ userId, coachId: coach.id, tier, managed: true });
  });

  revalidatePath("/", "layout");
  redirect(`/coach/athletes/${userId}?saved=player-added`);
}

/** Removes a managed player and everything in their plan. Only for players the consultant added. */
export async function removeManagedPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const athleteId = String(formData.get("athleteId") ?? "");
  const profile = await db.query.athleteProfiles.findFirst({
    columns: { userId: true, managed: true },
    where: and(eq(athleteProfiles.userId, athleteId), eq(athleteProfiles.coachId, coach.id)),
  });
  if (!profile) return { error: "That player isn't on your roster." };
  if (!profile.managed) return { error: "Only players you added yourself can be removed here." };
  if (formData.get("confirm") !== "on") return { error: "Please fix the highlighted fields.", fieldErrors: { confirm: "Tick the box to confirm." } };

  await deleteAccount(athleteId);
  revalidatePath("/", "layout");
  redirect("/coach?removed=1");
}
