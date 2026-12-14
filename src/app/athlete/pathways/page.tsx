import type { Metadata } from "next";
import { PathwaysBody } from "@/components/v3/pages";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pathways" };

/** Where the player is aiming to be, the road there, and the most pressing goal. */
export default async function Page({ searchParams }: PageProps<"/athlete/pathways">) {
  const user = await requireAthlete();
  const { saved } = await searchParams;
  return <PathwaysBody athleteId={user.id} base="/athlete" viewerRole="athlete" saved={saved} />;
}
