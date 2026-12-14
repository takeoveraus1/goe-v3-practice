import type { Metadata } from "next";
import { ContactsHome } from "@/components/contacts/contacts-home";
import { db } from "@/db";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Contact Register" };

/** The player's contacts list. The consultant keeps it for players they manage; anyone else's is see-and-download only. */
export default async function CoachContactsPage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/contacts">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const [query, player] = await Promise.all([searchParams, db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, athleteId) })]);
  return (
    <div className="max-w-5xl">
      <h2 className="text-xl font-semibold tracking-tight">Contact Register</h2>
      <p className="mb-4 mt-2 text-sm text-ink-3">
        {profile.managed
          ? "Their list of coaches, scouts, recruiters and trainers. Add people, keep it up to date, and note when they were last in touch."
          : "The player's list of coaches, scouts, recruiters and trainers. They keep it themselves – you can see it and download it."}
      </p>
      <ContactsHome
        athleteId={athleteId}
        base={`/coach/athletes/${athleteId}/contacts`}
        canEdit={profile.managed}
        forConsultant
        playerName={player?.name ?? "This player"}
        params={query}
      />
    </div>
  );
}
