import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { RemoveManagedPlayer } from "@/components/coach/remove-managed-player";
import { DashboardBody } from "@/components/v3/pages";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Athlete dashboard" };

export default async function Page({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const { saved } = await searchParams;
  // Players the consultant added themselves can be removed here; everyone else deletes their own account.
  const managedName = profile.managed
    ? (await db.query.users.findFirst({ columns: { name: true }, where: eq(users.id, athleteId) }))?.name
    : undefined;
  return (
    <DashboardBody
      athleteId={athleteId}
      base={`/coach/athletes/${athleteId}`}
      viewerRole="coach"
      saved={saved}
      footer={managedName ? <RemoveManagedPlayer athleteId={athleteId} name={managedName} /> : undefined}
    />
  );
}
