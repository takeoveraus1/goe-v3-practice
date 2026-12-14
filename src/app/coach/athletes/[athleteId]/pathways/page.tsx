import type { Metadata } from "next";
import { PathwaysBody } from "@/components/v3/pages";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pathways" };

export default async function Page({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/pathways">) {
  const { athleteId } = await params;
  await requireCoachOfAthlete(athleteId);
  const { saved } = await searchParams;
  return <PathwaysBody athleteId={athleteId} base={`/coach/athletes/${athleteId}`} viewerRole="coach" saved={saved} />;
}
