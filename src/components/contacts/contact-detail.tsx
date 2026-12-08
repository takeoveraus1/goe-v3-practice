import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { deleteContact } from "@/app/actions/contacts";
import { Card } from "@/components/ui/card";
import { db } from "@/db";
import { FIELD_LABEL, socialHref, telHref, type ContactField } from "@/lib/contacts";
import type { ContactItem } from "@/lib/contacts-data";
import { formatDate, isoDateOf } from "@/lib/dates";
import { today, viewerTimeZone } from "@/lib/today";
import { ConfirmButton } from "./confirm-button";
import { ContactForm } from "./contact-form";

const link = "text-practice underline-offset-2 hover:underline";

/** One contact, read-only – for a consultant looking at a player's own list, or a player whose plan no longer has contacts. */
function ContactView({ contact, forConsultant }: { contact: ContactItem; forConsultant: boolean }) {
  const shown: [ContactField, ReactNode][] = [];
  const add = (key: ContactField, node: ReactNode) => shown.push([key, node]);
  if (contact.role) add("role", contact.role);
  if (contact.organization) add("organization", contact.organization);
  if (contact.level) add("level", contact.level);
  if (contact.email)
    add(
      "email",
      <a href={`mailto:${contact.email}`} className={`${link} break-all`}>
        {contact.email}
      </a>,
    );
  if (contact.phone)
    add(
      "phone",
      <a href={telHref(contact.phone)} className={link}>
        {contact.phone}
      </a>,
    );
  if (contact.social) {
    const href = socialHref(contact.social);
    add(
      "social",
      href ? (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`${link} break-all`}>
          {contact.social}
        </a>
      ) : (
        contact.social
      ),
    );
  }
  if (contact.howMet) add("howMet", contact.howMet);
  if (contact.lastContact) add("lastContact", formatDate(contact.lastContact, { day: "numeric", month: "short", year: "numeric" }));
  if (contact.nextStep) add("nextStep", contact.nextStep);
  if (contact.notes) add("notes", <span className="whitespace-pre-line">{contact.notes}</span>);

  return (
    <Card className="p-5">
      {shown.length ? (
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {shown.map(([key, node]) => (
            <div key={key} className={key === "notes" ? "sm:col-span-2" : undefined}>
              <dt className="text-xs font-medium uppercase tracking-wider text-ink-3">
                {key === "howMet" && forConsultant ? "How they know them" : FIELD_LABEL[key]}
              </dt>
              <dd className="mt-1 break-words text-sm text-ink">{node}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-ink-3">Nothing else saved for this contact.</p>
      )}
    </Card>
  );
}

/** One contact: changed in place by whoever can, otherwise shown read-only. */
export async function ContactDetail({
  contact,
  base,
  canEdit,
  canDelete,
  forConsultant,
}: {
  contact: ContactItem;
  /** The contacts list this contact is on. */
  base: string;
  canEdit: boolean;
  canDelete: boolean;
  forConsultant: boolean;
}) {
  const [day, timeZone, source] = await Promise.all([
    today(),
    viewerTimeZone(),
    contact.sourceFileId ? db.query.playerFiles.findFirst({ columns: { id: true, name: true }, where: (f, { eq }) => eq(f.id, contact.sourceFileId!) }) : null,
  ]);
  const added = formatDate(isoDateOf(contact.createdAt, timeZone), { day: "numeric", month: "short", year: "numeric" });
  return (
    <div>
      <Link href={base} className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        All contacts
      </Link>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold tracking-tight sm:text-2xl">{contact.name}</h1>
          <p className="mt-0.5 text-sm text-ink-3">
            Added {added}
            {source ? (
              <>
                {" "}
                from{" "}
                <Link href={`${base}/files/${source.id}`} className="hover:text-ink hover:underline">
                  {source.name}
                </Link>
              </>
            ) : null}
          </p>
        </div>
        {canDelete ? (
          <div className="shrink-0">
            <ConfirmButton
              action={deleteContact}
              fields={{ contactId: contact.id }}
              label="Delete contact"
              question={`Delete ${contact.name} for good?`}
              yesLabel="Yes, delete"
              pendingLabel="Deleting…"
            />
          </div>
        ) : null}
      </div>
      {canEdit ? (
        <ContactForm defaults={contact} contactId={contact.id} cancelHref={base} today={day} forConsultant={forConsultant} />
      ) : (
        <ContactView contact={contact} forConsultant={forConsultant} />
      )}
    </div>
  );
}
