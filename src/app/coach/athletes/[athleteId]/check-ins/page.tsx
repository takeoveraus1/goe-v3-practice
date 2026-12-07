import type { Metadata } from "next";
import { CheckInsBody } from "@/components/v3/pages";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Check-ins" };

export default async function Page({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/check-ins">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const { saved } = await searchParams;
  return <CheckInsBody athleteId={athleteId} base={`/coach/athletes/${athleteId}`} viewerRole="coach" canCheckIn={profile.managed} saved={saved} />;
}
