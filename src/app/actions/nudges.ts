"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

const NUDGE_ID = /^[a-z_]+:[a-z_]+$/;
const NUDGE_HIDE_DAYS = 30;

/** "Not now" on an upgrade nudge: hides that nudge for 30 days on this device. */
export async function hideNudge(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!NUDGE_ID.test(id)) return;
  (await cookies()).set(`goe_nudge_${id.replace(":", "_")}`, "1", {
    maxAge: NUDGE_HIDE_DAYS * 24 * 60 * 60,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/athlete", "layout");
}
