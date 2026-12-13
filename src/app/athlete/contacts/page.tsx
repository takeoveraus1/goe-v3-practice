import type { Metadata } from "next";
import { ContactsHome } from "@/components/contacts/contacts-home";
import { PageHeader } from "@/components/shell/app-shell";
import { NotInPlan } from "@/components/tiers/not-in-plan";
import { hasFeature } from "@/config/tiers";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireAthlete } from "@/lib/auth/dal";
import { listContactFiles, listContacts } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Contact Register" };

/** The player's contacts list (Self-directed and GOE Directed). */
export default async function MyContactsPage({ searchParams }: PageProps<"/athlete/contacts">) {
  const user = await requireAthlete();
  const [tier, params] = await Promise.all([getAthleteTier(user.id), searchParams]);
  const included = hasFeature(tier, "contacts");
  // On a plan without contacts: the usual "not in your plan" screen – unless they kept a list before, which stays theirs.
  if (!included) {
    const [contacts, files] = await Promise.all([listContacts(user.id), listContactFiles(user.id)]);
    if (!contacts.length && !files.length) return <NotInPlan feature="contacts" tier={tier} />;
  }
  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow={V3_VERSION_LABEL}
        title="Contact Register"
        description="Your list of coaches, scouts, recruiters and trainers. Add to it, keep it up to date, and note when you were last in touch. Your consultant can see it too."
      />
      <ContactsHome athleteId={user.id} base="/athlete/contacts" canEdit={included} locked={!included} forConsultant={false} playerName={user.name} params={params} />
    </div>
  );
}
