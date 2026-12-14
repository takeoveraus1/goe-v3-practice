import type { Metadata } from "next";
import { DevelopmentBody } from "@/components/v3/pages";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Player Development" };

/** The training block, week by week. */
export default async function Page({ searchParams }: PageProps<"/athlete/development">) {
  const user = await requireAthlete();
  const { saved } = await searchParams;
  return <DevelopmentBody athleteId={user.id} base="/athlete" viewerRole="athlete" saved={saved} />;
}
