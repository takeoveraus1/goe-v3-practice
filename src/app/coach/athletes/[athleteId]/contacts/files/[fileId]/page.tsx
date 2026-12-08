import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactFileViewer, FileImportBar } from "@/components/contacts/file-viewer";
import { db } from "@/db";
import { requireCoachOfAthlete } from "@/lib/auth/dal";
import { getContactFile } from "@/lib/contacts-data";

export const metadata: Metadata = { title: "Contacts file" };

/** One of the player's contacts files, shown on screen for their consultant. */
export default async function CoachContactFilePage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/contacts/files/[fileId]">) {
  const [{ athleteId, fileId }, { saved }] = await Promise.all([params, searchParams]);
  const { profile } = await requireCoachOfAthlete(athleteId);
  const [file, player] = await Promise.all([
    getContactFile(fileId),
    db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, athleteId) }),
  ]);
  if (!file || file.athleteId !== athleteId) notFound();
  const base = `/coach/athletes/${athleteId}/contacts`;
  return (
    <ContactFileViewer file={file} backHref={`${base}/import`} forConsultant playerName={player?.name ?? "the player"} saved={saved}>
      <FileImportBar file={file} base={base} canEdit={profile.managed} forConsultant />
    </ContactFileViewer>
  );
}
