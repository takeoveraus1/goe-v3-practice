import type { Metadata } from "next";
import { NewSessionBody } from "@/components/schedule/bodies";
import { requireAthlete } from "@/lib/auth/dal";
import { planGate } from "@/components/tiers/not-in-plan";

export const metadata: Metadata = { title: "Add a session" };

export default async function NewSessionPage({ searchParams }: PageProps<"/athlete/week/new">) {
  const user = await requireAthlete();
  const blocked = await planGate(user.id, "schedule");
  if (blocked) return blocked;
  const { date } = await searchParams;
  return <NewSessionBody athleteId={user.id} base="/athlete/week" dateParam={date} />;
}
