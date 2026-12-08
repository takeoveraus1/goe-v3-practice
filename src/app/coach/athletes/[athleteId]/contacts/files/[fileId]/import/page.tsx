import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ImportStep } from "@/components/contacts/import-step";
import { requireCoachOfAthlete } from "@/lib/auth/dal";
import { getContactFile } from "@/lib/contacts-data";

export const metadata: Metadata = { title: "Add contacts from a file" };

/** Turning one of a managed player's files into contacts. */
export default async function CoachImportFromFilePage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/contacts/files/[fileId]/import">) {
  const [{ athleteId, fileId }, { saved }] = await Promise.all([params, searchParams]);
  const { profile } = await requireCoachOfAthlete(athleteId);
  const file = await getContactFile(fileId);
  if (!file || file.athleteId !== athleteId || !profile.managed) notFound();
  return (
    <div className="max-w-4xl">
      <ImportStep file={file} base={`/coach/athletes/${athleteId}/contacts`} forConsultant saved={saved} />
    </div>
  );
}
