import type { Metadata } from "next";
import { SessionBody } from "@/components/schedule/bodies";
import { requireAthlete } from "@/lib/auth/dal";
import { planGate } from "@/components/tiers/not-in-plan";

export const metadata: Metadata = { title: "Log session" };

export default async function SessionPage({ params }: PageProps<"/athlete/week/[sessionId]">) {
  const user = await requireAthlete();
  const blocked = await planGate(user.id, "schedule");
  if (blocked) return blocked;
  const { sessionId } = await params;
  return <SessionBody sessionId={sessionId} athleteId={user.id} viewerRole="athlete" base="/athlete/week" />;
}
