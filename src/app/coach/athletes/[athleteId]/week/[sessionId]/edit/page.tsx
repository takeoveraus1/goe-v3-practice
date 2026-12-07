import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionEditBody } from "@/components/schedule/bodies";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Edit session" };

/** Only for players the consultant manages – everyone else edits their own sessions. */
export default async function CoachEditSessionPage({ params }: PageProps<"/coach/athletes/[athleteId]/week/[sessionId]/edit">) {
  const { athleteId, sessionId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  if (!profile.managed) notFound();
  return <SessionEditBody sessionId={sessionId} athleteId={athleteId} base={`/coach/athletes/${athleteId}/week`} />;
}
