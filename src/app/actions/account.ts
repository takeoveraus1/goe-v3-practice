"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { DEMO_ACCOUNTS } from "@/config/demo";
import { db } from "@/db";
import { users } from "@/db/schema";
import { deleteAccount } from "@/lib/account";
import { getCurrentUser } from "@/lib/auth/dal";
import { verifyPassword } from "@/lib/auth/password";
import { deleteSession } from "@/lib/auth/session";
import type { FormState } from "@/lib/form-state";

/** "Delete my account": needs their password and a tick to confirm. Permanent. */
export async function deleteMyAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (DEMO_ACCOUNTS.some((a) => a.email === user.email)) {
    return { error: "Demo accounts can't be deleted – other people use them to try the app." };
  }
  const fieldErrors: Record<string, string> = {};
  const row = await db.query.users.findFirst({ columns: { passwordHash: true }, where: eq(users.id, user.id) });
  if (!row || !(await verifyPassword(String(formData.get("password") ?? ""), row.passwordHash))) fieldErrors.password = "That password isn't right.";
  if (formData.get("confirm") !== "on") fieldErrors.confirm = "Tick the box to confirm.";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  await deleteAccount(user.id);
  await deleteSession();
  redirect("/login?deleted=1");
}
