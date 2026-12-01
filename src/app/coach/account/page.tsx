import type { Metadata } from "next";
import { AccountBody } from "@/components/account/account-body";
import { requireCoach } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Account" };

export default async function CoachAccountPage() {
  const user = await requireCoach();
  return <AccountBody user={user} tier={null} />;
}
