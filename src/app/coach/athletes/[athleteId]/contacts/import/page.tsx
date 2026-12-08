import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { ContactsBody } from "@/components/contacts/contacts-body";
import { db } from "@/db";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Import contacts" };

/** Upload a spreadsheet to fill a managed player's contacts list, and the files uploaded so far. */
export default async function CoachImportContactsPage({ params }: PageProps<"/coach/athletes/[athleteId]/contacts/import">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const player = await db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, athleteId) });
  const base = `/coach/athletes/${athleteId}/contacts`;
  return (
    <div className="max-w-3xl">
      <Link href={base} className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        All contacts
      </Link>
      <h1 className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">{profile.managed ? "Import from a file" : "Uploaded files"}</h1>
      <ContactsBody athleteId={athleteId} base={base} forConsultant canUpload={profile.managed} canDelete={profile.managed} playerName={player?.name ?? "This player"} />
    </div>
  );
}
