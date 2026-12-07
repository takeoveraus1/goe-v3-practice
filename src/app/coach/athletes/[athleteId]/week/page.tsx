import type { Metadata } from "next";
import { WeekBody } from "@/components/schedule/bodies";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Athlete schedule" };

export default async function CoachWeekPage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/week">) {
  const { athleteId } = await params;
  await requireCoachOfAthlete(athleteId);
  const { week, saved } = await searchParams;
  return <WeekBody athleteId={athleteId} viewerRole="coach" base={`/coach/athletes/${athleteId}/week`} weekParam={week} saved={saved} />;
}
