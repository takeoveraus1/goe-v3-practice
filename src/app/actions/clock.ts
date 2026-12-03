"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/config/demo";
import { CLOCK_OFFSET_COOKIE, MAX_CLOCK_OFFSET_DAYS, clockOffsetDays } from "@/lib/today";

/**
 * Fast-forward for testing (practice/demo mode only): "+1 day", "+1 week", or
 * back to the real date. Only changes this browser's idea of today.
 */
export async function moveClock(formData: FormData): Promise<void> {
  if (!isDemoMode()) return;
  const store = await cookies();
  const add = Number(formData.get("days"));
  const next = formData.get("reset") === "1" ? 0 : Math.min((await clockOffsetDays()) + (Number.isInteger(add) && add > 0 ? add : 0), MAX_CLOCK_OFFSET_DAYS);
  if (next === 0) store.delete(CLOCK_OFFSET_COOKIE);
  else store.set(CLOCK_OFFSET_COOKIE, String(next), { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 30 });
  revalidatePath("/", "layout");
}
