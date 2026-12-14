import type { Metadata } from "next";
import { DevelopmentBody } from "@/components/v3/pages";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Player Development" };

export default async function Page({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/development">) {
  const { athleteId } = await params;
  await requireCoachOfAthlete(athleteId);
  const { saved } = await searchParams;
  return <DevelopmentBody athleteId={athleteId} base={`/coach/athletes/${athleteId}`} viewerRole="coach" saved={saved} />;
}
