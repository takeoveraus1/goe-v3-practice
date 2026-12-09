import type { Metadata } from "next";
import { AccountBody } from "@/components/account/account-body";
import { requireUser } from "@/lib/auth/dal";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Account" };

export default async function AthleteAccountPage() {
  const user = await requireUser("athlete");
  return <AccountBody user={user} tier={await getAthleteTier(user.id)} />;
}
