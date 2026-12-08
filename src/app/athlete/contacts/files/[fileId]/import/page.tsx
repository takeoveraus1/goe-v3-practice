import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ImportStep } from "@/components/contacts/import-step";
import { hasFeature } from "@/config/tiers";
import { requireAthlete } from "@/lib/auth/dal";
import { getContactFile } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Add contacts from a file" };

/** Turning one of the player's files into contacts. */
export default async function ImportFromFilePage({ params, searchParams }: PageProps<"/athlete/contacts/files/[fileId]/import">) {
  const user = await requireAthlete();
  const [{ fileId }, { saved }] = await Promise.all([params, searchParams]);
  const [file, tier] = await Promise.all([getContactFile(fileId), getAthleteTier(user.id)]);
  if (!file || file.athleteId !== user.id) notFound();
  if (!hasFeature(tier, "contacts")) redirect(`/athlete/contacts/files/${fileId}`);
  return (
    <div className="max-w-4xl">
      <ImportStep file={file} base="/athlete/contacts" forConsultant={false} saved={saved} />
    </div>
  );
}
