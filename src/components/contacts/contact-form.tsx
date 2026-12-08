"use client";

import { saveContact } from "@/app/actions/contacts";
import { ButtonLink } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { Section } from "@/components/v3/forms/form-bits";
import { ROLE_SUGGESTIONS, type ContactValues } from "@/lib/contacts";
import { useFormAction } from "@/lib/use-form-action";

/** Add a contact, or change one. Only the name is needed. */
export function ContactForm({
  defaults,
  contactId,
  athleteId,
  cancelHref,
  today,
  forConsultant = false,
}: {
  defaults: ContactValues;
  /** Set when changing a contact that's already on the list. */
  contactId?: string;
  /** Set when a consultant adds to the list of a player they manage. */
  athleteId?: string;
  cancelHref: string;
  /** YYYY-MM-DD – the last contact can't be after it. */
  today: string;
  forConsultant?: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(saveContact);
  const e = state.fieldErrors ?? {};
  const v = (key: keyof ContactValues) => defaults[key] ?? "";
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {contactId ? <input type="hidden" name="contactId" value={contactId} /> : null}
      {athleteId ? <input type="hidden" name="athleteId" value={athleteId} /> : null}

      <Section title="Who they are">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" error={e.name} className="sm:col-span-2" hint="A person, or an office like “Recruiting office”.">
            <Input id="name" name="name" maxLength={120} autoComplete="off" required defaultValue={v("name")} />
          </Field>
          <Field label="Role" htmlFor="role" error={e.role} hint="e.g. Head coach, Scout, Recruiter">
            <Input id="role" name="role" maxLength={80} autoComplete="off" list="contact-roles" defaultValue={v("role")} />
            <datalist id="contact-roles">
              {ROLE_SUGGESTIONS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Field>
          <Field label="Team / school / program" htmlFor="organization" error={e.organization}>
            <Input id="organization" name="organization" maxLength={120} autoComplete="off" defaultValue={v("organization")} />
          </Field>
          <Field label="Level" htmlFor="level" error={e.level} hint="e.g. NCAA D1, JUCO, NBL1, U18 state league">
            <Input id="level" name="level" maxLength={80} autoComplete="off" defaultValue={v("level")} />
          </Field>
          <Field label={forConsultant ? "How they know them" : "How you know them"} htmlFor="howMet" error={e.howMet} hint="e.g. Met at state trials">
            <Input id="howMet" name="howMet" maxLength={200} autoComplete="off" defaultValue={v("howMet")} />
          </Field>
        </div>
      </Section>

      <Section title="How to reach them">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Email" htmlFor="email" error={e.email}>
            <Input id="email" name="email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" maxLength={254} defaultValue={v("email")} />
          </Field>
          <Field label="Phone" htmlFor="phone" error={e.phone}>
            <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" maxLength={40} defaultValue={v("phone")} />
          </Field>
          <Field label="Instagram / X" htmlFor="social" error={e.social} hint="A handle or a link">
            <Input id="social" name="social" autoComplete="off" autoCapitalize="none" maxLength={120} placeholder="@handle" defaultValue={v("social")} />
          </Field>
        </div>
      </Section>

      <Section title="Keeping in touch">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Last contact" htmlFor="lastContact" error={e.lastContact} hint={forConsultant ? "When they were last in touch." : "When you were last in touch."}>
            <Input id="lastContact" name="lastContact" type="date" max={today} defaultValue={v("lastContact")} />
          </Field>
          <Field label="Next step" htmlFor="nextStep" error={e.nextStep} hint="e.g. Send highlights by 15 Dec">
            <Input id="nextStep" name="nextStep" maxLength={200} autoComplete="off" defaultValue={v("nextStep")} />
          </Field>
          <Field label="Notes" htmlFor="notes" error={e.notes} className="sm:col-span-2">
            <Textarea id="notes" name="notes" rows={4} maxLength={2000} defaultValue={v("notes")} />
          </Field>
        </div>
      </Section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <FormMessage state={state} />
        <div className="flex justify-end gap-2">
          <ButtonLink href={cancelHref} variant="ghost">
            Cancel
          </ButtonLink>
          <SubmitButton pending={pending} size="lg">
            {contactId ? "Save" : "Add contact"}
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
