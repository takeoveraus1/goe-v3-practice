import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ContactForm } from "@/components/contacts/contact-form";
import { PageHeader } from "@/components/shell/app-shell";
import { hasFeature } from "@/config/tiers";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireAthlete } from "@/lib/auth/dal";
import { EMPTY_CONTACT } from "@/lib/contacts";
import { getAthleteTier } from "@/lib/tiers";
import { today } from "@/lib/today";

export const metadata: Metadata = { title: "Add a contact" };

export default async function NewContactPage() {
  const user = await requireAthlete();
  if (!hasFeature(await getAthleteTier(user.id), "contacts")) redirect("/athlete/contacts");
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={V3_VERSION_LABEL} title="Add a contact" description="Only the name is needed – fill in whatever else you know." />
      <ContactForm defaults={EMPTY_CONTACT} cancelHref="/athlete/contacts" today={await today()} />
    </div>
  );
}
