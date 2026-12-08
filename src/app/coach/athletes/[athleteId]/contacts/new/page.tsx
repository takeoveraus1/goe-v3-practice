import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactForm } from "@/components/contacts/contact-form";
import { requireCoachOfAthlete } from "@/lib/auth/dal";
import { EMPTY_CONTACT } from "@/lib/contacts";
import { today } from "@/lib/today";

export const metadata: Metadata = { title: "Add a contact" };

export default async function CoachNewContactPage({ params }: PageProps<"/coach/athletes/[athleteId]/contacts/new">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  if (!profile.managed) notFound();
  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Add a contact</h1>
      <p className="mb-4 mt-1 text-sm text-ink-3">Only the name is needed – fill in whatever else you know.</p>
      <ContactForm defaults={EMPTY_CONTACT} athleteId={athleteId} cancelHref={`/coach/athletes/${athleteId}/contacts`} today={await today()} forConsultant />
    </div>
  );
}
