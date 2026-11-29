import type { Metadata } from "next";
import { SessionBody } from "@/components/schedule/bodies";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Log session" };

export default async function SessionPage({ params }: PageProps<"/athlete/week/[sessionId]">) {
  const user = await requireAthlete();
  const { sessionId } = await params;
  return <SessionBody sessionId={sessionId} athleteId={user.id} viewerRole="athlete" base="/athlete/week" />;
}
