import type { Metadata } from "next";
import { ContactsBody } from "@/components/contacts/contacts-body";
import { PageHeader } from "@/components/shell/app-shell";
import { NotInPlan } from "@/components/tiers/not-in-plan";
import { hasFeature } from "@/config/tiers";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireAthlete } from "@/lib/auth/dal";
import { listContactFiles } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "My contacts" };

/** The player's contacts list (Self-directed and GOE Directed). */
export default async function MyContactsPage() {
  const user = await requireAthlete();
  const tier = await getAthleteTier(user.id);
  const included = hasFeature(tier, "contacts");
  // On a plan without contacts: the usual "not in your plan" screen – unless they uploaded files before, which stay theirs.
  if (!included && (await listContactFiles(user.id)).length === 0) return <NotInPlan feature="contacts" tier={tier} />;
  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={V3_VERSION_LABEL}
        title="My contacts"
        description="Keep your list of coaches, scouts, recruiters and trainers here. Your consultant can see and download it too."
      />
      <ContactsBody athleteId={user.id} forConsultant={false} canUpload={included} canDelete locked={!included} playerName={user.name} viewBase="/athlete/contacts" />
    </div>
  );
}
