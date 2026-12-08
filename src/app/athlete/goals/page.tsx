import type { Metadata } from "next";
import { planGate } from "@/components/tiers/not-in-plan";
import { GoalsEditBody } from "@/components/v3/pages";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Action Steps" };

export default async function Page() {
  const user = await requireAthlete();
  const blocked = await planGate(user.id, "action_steps");
  if (blocked) return blocked;
  return <GoalsEditBody athleteId={user.id} base="/athlete" />;
}
