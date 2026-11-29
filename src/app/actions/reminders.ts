"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { REMINDER_MODES, users, v3NotificationPrefs, type NotificationChannelName, type ReminderMode } from "@/db/schema";
import { getCurrentUser, requireAthlete } from "@/lib/auth/dal";
import { isValidTimeZone } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import { normalizePhone } from "@/lib/phone";
import { stopToken } from "@/lib/reminders/run";

type Prefs = Partial<Pick<typeof v3NotificationPrefs.$inferInsert, "mode" | "emailOn" | "smsOn">>;

async function savePrefs(athleteId: string, prefs: Prefs) {
  await db
    .insert(v3NotificationPrefs)
    .values({ athleteId, ...prefs, updatedAt: Date.now() })
    .onConflictDoUpdate({ target: v3NotificationPrefs.athleteId, set: { ...prefs, updatedAt: Date.now() } });
}

/**
 * When (after each session, end-of-day summary, or off) and how (email, text
 * or both) a player is reminded, plus the mobile number texts go to.
 */
export async function saveReminderSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const athlete = await requireAthlete();
  const mode = String(formData.get("mode") ?? "");
  if (!(REMINDER_MODES as readonly string[]).includes(mode)) return { error: "Choose when you'd like to be reminded.", fieldErrors: { mode: "Choose one." } };
  const emailOn = formData.get("email") === "on";
  const smsOn = formData.get("sms") === "on";
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = rawPhone ? normalizePhone(rawPhone) : null;

  const fieldErrors: Record<string, string> = {};
  if (rawPhone && !phone) fieldErrors.phone = "That doesn't look like a mobile number. Try something like 0412 345 678.";
  else if (smsOn && !phone) fieldErrors.phone = "Add your mobile number to get texts.";
  if (mode !== "off" && !emailOn && !smsOn) fieldErrors.channels = "Choose email, text or both – or set reminders to Off.";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  await savePrefs(athlete.id, { mode: mode as ReminderMode, emailOn, smsOn });
  await db.update(users).set({ phone }).where(eq(users.id, athlete.id));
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

const STOPPED: Record<NotificationChannelName | "all", { prefs: Prefs; message: string }> = {
  email: { prefs: { emailOn: false }, message: "Done – no more reminder emails." },
  sms: { prefs: { smsOn: false }, message: "Done – no more reminder texts." },
  all: { prefs: { mode: "off" }, message: "Done – you won't get any more reminders." },
};

/** The "stop" link in every email and text. Works without logging in; the link is signed per player. */
export async function stopReminders(_prev: FormState, formData: FormData): Promise<FormState> {
  const athleteId = String(formData.get("a") ?? "");
  const token = String(formData.get("t") ?? "");
  const channel = formData.get("c");
  const what = channel === "email" || channel === "sms" ? channel : "all";
  if (!athleteId || token !== (await stopToken(athleteId))) return { error: "This link isn't valid any more. You can turn reminders off in the app instead." };
  const exists = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.id, athleteId) });
  if (!exists) return { error: "This link isn't valid any more." };
  await savePrefs(athleteId, STOPPED[what].prefs);
  return { success: `${STOPPED[what].message} You can turn them back on any time in the app, under Reminders.` };
}
