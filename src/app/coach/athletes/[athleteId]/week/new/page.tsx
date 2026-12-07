import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewSessionBody } from "@/components/schedule/bodies";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Add a session" };

/** Only for players the consultant manages – everyone else plans their own week. */
export default async function CoachNewSessionPage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/week/new">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  if (!profile.managed) notFound();
  const { date } = await searchParams;
  return <NewSessionBody athleteId={athleteId} base={`/coach/athletes/${athleteId}/week`} dateParam={date} />;
}
