import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactDetail } from "@/components/contacts/contact-detail";
import { hasFeature } from "@/config/tiers";
import { requireAthlete } from "@/lib/auth/dal";
import { getContact } from "@/lib/contacts-data";
import { getAthleteTier } from "@/lib/tiers";

export const metadata: Metadata = { title: "Contact" };

/** One of the player's contacts, to change or delete. */
export default async function MyContactPage({ params }: PageProps<"/athlete/contacts/[contactId]">) {
  const user = await requireAthlete();
  const { contactId } = await params;
  const [contact, tier] = await Promise.all([getContact(contactId), getAthleteTier(user.id)]);
  if (!contact || contact.athleteId !== user.id) notFound();
  return (
    <div className="max-w-3xl">
      <ContactDetail contact={contact} base="/athlete/contacts" canEdit={hasFeature(tier, "contacts")} canDelete forConsultant={false} />
    </div>
  );
}
