import type { Metadata } from "next";
import { SessionEditBody } from "@/components/schedule/bodies";
import { requireAthlete } from "@/lib/auth/dal";
import { planGate } from "@/components/tiers/not-in-plan";

export const metadata: Metadata = { title: "Edit session" };

export default async function EditSessionPage({ params }: PageProps<"/athlete/week/[sessionId]/edit">) {
  const user = await requireAthlete();
  const blocked = await planGate(user.id, "schedule");
  if (blocked) return blocked;
  const { sessionId } = await params;
  return <SessionEditBody sessionId={sessionId} athleteId={user.id} base="/athlete/week" />;
}
