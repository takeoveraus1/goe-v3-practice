import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactDetail } from "@/components/contacts/contact-detail";
import { requireCoachOfAthlete } from "@/lib/auth/dal";
import { getContact } from "@/lib/contacts-data";

export const metadata: Metadata = { title: "Contact" };

/** One of the player's contacts: changed by the consultant for players they manage, otherwise read-only. */
export default async function CoachContactPage({ params }: PageProps<"/coach/athletes/[athleteId]/contacts/[contactId]">) {
  const { athleteId, contactId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const contact = await getContact(contactId);
  if (!contact || contact.athleteId !== athleteId) notFound();
  return (
    <div className="max-w-3xl">
      <ContactDetail contact={contact} base={`/coach/athletes/${athleteId}/contacts`} canEdit={profile.managed} canDelete={profile.managed} forConsultant />
    </div>
  );
}
