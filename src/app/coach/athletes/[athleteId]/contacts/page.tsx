import type { Metadata } from "next";
import { ContactsBody } from "@/components/contacts/contacts-body";
import { db } from "@/db";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Contacts" };

/** The player's contacts list. The consultant uploads for players they manage; anyone else's are view and download only. */
export default async function CoachContactsPage({ params }: PageProps<"/coach/athletes/[athleteId]/contacts">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const player = await db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, athleteId) });
  return (
    <div className="max-w-3xl">
      <p className="mb-4 text-sm text-ink-3">
        {profile.managed
          ? "Their list of coaches, scouts, recruiters and trainers. Upload a new version whenever it changes."
          : "The player's list of coaches, scouts, recruiters and trainers. They upload these themselves – you can download them."}
      </p>
      <ContactsBody athleteId={athleteId} forConsultant canUpload={profile.managed} canDelete={profile.managed} playerName={player?.name ?? "This player"} viewBase={`/coach/athletes/${athleteId}/contacts`} />
    </div>
  );
}
