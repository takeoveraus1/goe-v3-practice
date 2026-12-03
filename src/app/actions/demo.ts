"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/config/demo";
import { refreshDemoPlayers } from "@/db/demo-refresh";
import { getCurrentUser } from "@/lib/auth/dal";
import { today } from "@/lib/today";

/** Practice/demo mode: start Jordan, Mia and Tom again with fresh plans around today (fast-forwarded if it's on). */
export async function resetDemoPlayers(): Promise<void> {
  if (!isDemoMode() || !(await getCurrentUser())) return;
  await refreshDemoPlayers(await today());
  revalidatePath("/", "layout");
}
