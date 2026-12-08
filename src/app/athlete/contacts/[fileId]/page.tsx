import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactFileViewer } from "@/components/contacts/file-viewer";
import { requireAthlete } from "@/lib/auth/dal";
import { getContactFile } from "@/lib/contacts-data";

export const metadata: Metadata = { title: "Contacts file" };

/** One of the player's contacts files, shown on screen. */
export default async function MyContactFilePage({ params, searchParams }: PageProps<"/athlete/contacts/[fileId]">) {
  const user = await requireAthlete();
  const [{ fileId }, { saved }] = await Promise.all([params, searchParams]);
  const file = await getContactFile(fileId);
  if (!file || file.athleteId !== user.id) notFound();
  return <ContactFileViewer file={file} backHref="/athlete/contacts" forConsultant={false} playerName={user.name} saved={saved} />;
}
