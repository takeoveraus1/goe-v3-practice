import type { Metadata } from "next";
import { SessionBody } from "@/components/schedule/bodies";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Session" };

export default async function CoachSessionPage({ params }: PageProps<"/coach/athletes/[athleteId]/week/[sessionId]">) {
  const { athleteId, sessionId } = await params;
  await requireCoachOfAthlete(athleteId);
  return <SessionBody sessionId={sessionId} athleteId={athleteId} viewerRole="coach" base={`/coach/athletes/${athleteId}/week`} />;
}
