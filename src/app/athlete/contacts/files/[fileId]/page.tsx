import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactFileViewer, FileImportBar } from "@/components/contacts/file-viewer";
import { hasFeature } from "@/config/tiers";
import { requireAthlete } from "@/lib/auth/dal";
import { getContactFile } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Contacts file" };

/** One of the player's contacts files, shown on screen. */
export default async function MyContactFilePage({ params, searchParams }: PageProps<"/athlete/contacts/files/[fileId]">) {
  const user = await requireAthlete();
  const [{ fileId }, { saved }] = await Promise.all([params, searchParams]);
  const [file, tier] = await Promise.all([getContactFile(fileId), getAthleteTier(user.id)]);
  if (!file || file.athleteId !== user.id) notFound();
  return (
    <ContactFileViewer file={file} backHref="/athlete/contacts/import" forConsultant={false} playerName={user.name} saved={saved}>
      <FileImportBar file={file} base="/athlete/contacts" canEdit={hasFeature(tier, "contacts")} forConsultant={false} />
    </ContactFileViewer>
  );
}
