import type { Metadata } from "next";
import { AccountBody } from "@/components/account/account-body";
import { requireAthlete } from "@/lib/auth/dal";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Account" };

export default async function AthleteAccountPage() {
  const user = await requireAthlete();
  return <AccountBody user={user} tier={await getAthleteTier(user.id)} />;
}
