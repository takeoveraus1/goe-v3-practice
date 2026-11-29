import type { Metadata } from "next";
import { NewSessionBody } from "@/components/schedule/bodies";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Add a session" };

export default async function NewSessionPage({ searchParams }: PageProps<"/athlete/week/new">) {
  const user = await requireAthlete();
  const { date } = await searchParams;
  return <NewSessionBody athleteId={user.id} base="/athlete/week" dateParam={date} />;
}
