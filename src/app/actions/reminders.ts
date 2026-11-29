"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, requireAthlete } from "@/lib/auth/dal";
import { isValidTimeZone } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import { normalizePhone } from "@/lib/phone";

/** The mobile number reminder texts go to. Players must have one. */
export async function saveMobileNumber(_prev: FormState, formData: FormData): Promise<FormState> {
  const athlete = await requireAthlete();
  const raw = String(formData.get("phone") ?? "").trim();
  const phone = normalizePhone(raw);
  if (!phone) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: { phone: raw ? "That doesn't look like a mobile number. Try something like 0412 345 678." : "Enter your mobile number." },
    };
  }
  await db.update(users).set({ phone }).where(eq(users.id, athlete.id));
  revalidatePath("/athlete", "layout");
  return { success: "Mobile number saved." };
}

/** Saves the browser's time zone so reminders go out in the player's local time. */
export async function reportTimeZone(zone: string): Promise<void> {
  if (!isValidTimeZone(zone)) return;
  const user = await getCurrentUser();
  if (!user) return;
  const row = await db.query.users.findFirst({ columns: { timeZone: true }, where: eq(users.id, user.id) });
  if (row && row.timeZone !== zone) await db.update(users).set({ timeZone: zone }).where(eq(users.id, user.id));
}
