"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { REMINDER_MODES, users, v3NotificationPrefs, type ReminderMode } from "@/db/schema";
import { getCurrentUser, requireAthlete } from "@/lib/auth/dal";
import { isValidTimeZone } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import { stopToken } from "@/lib/reminders/run";

async function setMode(athleteId: string, mode: ReminderMode) {
  await db
    .insert(v3NotificationPrefs)
    .values({ athleteId, mode, updatedAt: Date.now() })
    .onConflictDoUpdate({ target: v3NotificationPrefs.athleteId, set: { mode, updatedAt: Date.now() } });
}

/** One reminder per session (default), one end-of-day digest, or off. */
export async function saveReminderMode(_prev: FormState, formData: FormData): Promise<FormState> {
  const athlete = await requireAthlete();
  const mode = String(formData.get("mode") ?? "");
  if (!(REMINDER_MODES as readonly string[]).includes(mode)) return { error: "Choose how you'd like to be reminded." };
  await setMode(athlete.id, mode as ReminderMode);
  revalidatePath("/athlete", "layout");
  return { success: "Reminder settings saved." };
}

/** Saves the browser's time zone so reminders go out in the player's local time. */
export async function reportTimeZone(zone: string): Promise<void> {
  if (!isValidTimeZone(zone)) return;
  const user = await getCurrentUser();
  if (!user) return;
  const row = await db.query.users.findFirst({ columns: { timeZone: true }, where: eq(users.id, user.id) });
  if (row && row.timeZone !== zone) await db.update(users).set({ timeZone: zone }).where(eq(users.id, user.id));
}

/** The "stop these reminders" link in every email. Works without logging in; the link is signed. */
export async function stopReminders(_prev: FormState, formData: FormData): Promise<FormState> {
  const athleteId = String(formData.get("a") ?? "");
  const token = String(formData.get("t") ?? "");
  if (!athleteId || token !== (await stopToken(athleteId))) return { error: "This link isn't valid any more. You can turn reminders off in the app instead." };
  const exists = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.id, athleteId) });
  if (!exists) return { error: "This link isn't valid any more." };
  await setMode(athleteId, "off");
  return { success: "Done – you won't get any more reminder emails. You can turn them back on any time in the app." };
}
