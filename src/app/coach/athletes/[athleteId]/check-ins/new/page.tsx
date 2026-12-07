import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewCheckInBody } from "@/components/v3/pages";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Weekly check-in" };

/** Players check in for themselves – except the ones the consultant manages, who have no login. */
export default async function CoachNewCheckInPage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/check-ins/new">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  if (!profile.managed) notFound();
  const { week } = await searchParams;
  return <NewCheckInBody athleteId={athleteId} base={`/coach/athletes/${athleteId}`} forConsultant requestedWeek={week} />;
}
