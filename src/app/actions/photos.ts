"use server";

/**
 * A player's profile photo. Players add or change their own; a consultant does
 * it for the players they manage.
 */
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { playerPhotos } from "@/db/schema";
import { authorizeAthleteAccess, getCurrentUser } from "@/lib/auth/dal";
import type { FormState } from "@/lib/form-state";
import { isManagedPlayer } from "@/lib/managed-player";
import { PHOTO_MAX_BYTES, PHOTO_TYPE, isJpeg } from "@/lib/photos";

/** The player whose photo this is, if the person signed in may change it. */
async function photoOwner(formData: FormData): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "athlete") return user.id;
  const athleteId = String(formData.get("athleteId") ?? "");
  return (await authorizeAthleteAccess(athleteId)) && (await isManagedPlayer(athleteId)) ? athleteId : null;
}

export async function savePlayerPhoto(_prev: FormState, formData: FormData): Promise<FormState> {
  const athleteId = await photoOwner(formData);
  if (!athleteId) return { error: "You can't change this player's photo." };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photo first." };
  if (file.size > PHOTO_MAX_BYTES) return { error: "That photo is too big. Try another one." };
  const data = Buffer.from(await file.arrayBuffer());
  if (!isJpeg(data)) return { error: "That photo couldn't be read. Try a JPEG or PNG." };

  const user = await getCurrentUser();
  const values = { contentType: PHOTO_TYPE, data, updatedAt: Date.now(), updatedBy: user?.id ?? null };
  await db.insert(playerPhotos).values({ athleteId, ...values }).onConflictDoUpdate({ target: playerPhotos.athleteId, set: values });
  revalidatePath("/", "layout");
  return { success: "Photo saved." };
}

export async function removePlayerPhoto(_prev: FormState, formData: FormData): Promise<FormState> {
  const athleteId = await photoOwner(formData);
  if (!athleteId) return { error: "You can't change this player's photo." };
  await db.delete(playerPhotos).where(eq(playerPhotos.athleteId, athleteId));
  revalidatePath("/", "layout");
  return { success: "Photo removed." };
}
