import type { Metadata } from "next";
import { WeekBody } from "@/components/schedule/bodies";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "This week" };

export default async function AthleteWeekPage({ searchParams }: PageProps<"/athlete/week">) {
  const user = await requireAthlete();
  const { week, saved } = await searchParams;
  return <WeekBody athleteId={user.id} viewerRole="athlete" base="/athlete/week" weekParam={week} saved={saved} />;
}
