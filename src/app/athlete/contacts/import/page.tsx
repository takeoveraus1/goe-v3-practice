import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { ContactsBody } from "@/components/contacts/contacts-body";
import { PageHeader } from "@/components/shell/app-shell";
import { NotInPlan } from "@/components/tiers/not-in-plan";
import { hasFeature } from "@/config/tiers";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireAthlete } from "@/lib/auth/dal";
import { listContactFiles } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Import contacts" };

/** Upload a spreadsheet to fill the contacts list, and the files uploaded so far. */
export default async function ImportContactsPage() {
  const user = await requireAthlete();
  const tier = await getAthleteTier(user.id);
  const included = hasFeature(tier, "contacts");
  if (!included && (await listContactFiles(user.id)).length === 0) return <NotInPlan feature="contacts" tier={tier} />;
  return (
    <div className="max-w-3xl">
      <Link href="/athlete/contacts" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        All contacts
      </Link>
      <PageHeader eyebrow={V3_VERSION_LABEL} title={included ? "Import from a file" : "Uploaded files"} />
      <ContactsBody athleteId={user.id} base="/athlete/contacts" forConsultant={false} canUpload={included} canDelete locked={!included} playerName={user.name} />
    </div>
  );
}
