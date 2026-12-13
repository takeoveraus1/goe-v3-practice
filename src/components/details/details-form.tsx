"use client";

import { savePlayerDetails } from "@/app/actions/details";
import { ButtonLink } from "@/components/ui/button";
import { Field, FieldError, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { Section } from "@/components/v3/forms/form-bits";
import { HANDS, HAND_NAME, PLAYER_POSITIONS } from "@/config/player-details";
import { formatPhone } from "@/lib/phone";
import type { PlayerDetailsValues } from "@/lib/player-details";
import { useFormAction } from "@/lib/use-form-action";

/**
 * About me: date of birth, where they're based, school and team, socials and
 * highlights, and a parent or guardian. Players have to fill it in (socials and
 * highlights are optional; school and a parent or guardian only for under-18s).
 * A consultant filling it in for a player they manage can leave gaps.
 */
export function PlayerDetailsForm({
  defaults,
  cancelHref,
  athleteId,
  welcome = false,
  forConsultant = false,
}: {
  defaults: PlayerDetailsValues;
  cancelHref: string;
  /** Set when a consultant fills this in for a player they manage. */
  athleteId?: string;
  /** Before a player can use the platform: no way out until it's saved. */
  welcome?: boolean;
  forConsultant?: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(savePlayerDetails);
  const e = state.fieldErrors ?? {};
  const their = forConsultant ? "their" : "your";
  // Players have to fill most of this in, so the few optional fields say so.
  const optional = (label: string) => (forConsultant ? label : `${label} (optional)`);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {athleteId ? <input type="hidden" name="athleteId" value={athleteId} /> : null}
      {welcome ? <input type="hidden" name="welcome" value="1" /> : null}

      <Section title="The basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date of birth" htmlFor="dateOfBirth" error={e.dateOfBirth}>
            <Input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={defaults.dateOfBirth ?? ""} />
          </Field>
          <Field label={forConsultant ? "Where they're based" : "Where you're based"} htmlFor="basedIn" error={e.basedIn} hint="Suburb or city, and state. e.g. Parramatta, NSW">
            <Input id="basedIn" name="basedIn" autoComplete="address-level2" maxLength={80} defaultValue={defaults.basedIn ?? ""} />
          </Field>
          <Field label="Height (cm)" htmlFor="heightCm" error={e.heightCm}>
            <Input id="heightCm" name="heightCm" type="number" inputMode="numeric" min={100} max={250} placeholder="e.g. 185" defaultValue={defaults.heightCm ?? ""} />
          </Field>
          <Field label={optional("Weight (kg)")} htmlFor="weightKg" error={e.weightKg}>
            <Input id="weightKg" name="weightKg" type="number" inputMode="numeric" min={30} max={200} placeholder="e.g. 80" defaultValue={defaults.weightKg ?? ""} />
          </Field>
          <Field label="Dominant hand" htmlFor="hand" error={e.hand}>
            <Select id="hand" name="hand" defaultValue={defaults.hand ?? ""}>
              <option value="">Not set</option>
              {HANDS.map((h) => (
                <option key={h} value={h}>
                  {HAND_NAME[h]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <fieldset className="mt-4" aria-describedby={e.positions ? "positions-error" : undefined}>
          <legend className="text-sm font-medium text-ink-2">Position(s)</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {PLAYER_POSITIONS.map((p) => (
              <label key={p.key} className="relative">
                <input type="checkbox" name="positions" value={p.key} defaultChecked={defaults.positions.includes(p.key)} className="peer sr-only" />
                <span className="flex h-10 cursor-pointer items-center rounded-lg border border-line-strong bg-surface-2 px-4 text-sm font-medium text-ink-2 hover:border-ink-3 peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                  {p.name}
                </span>
              </label>
            ))}
          </div>
          <FieldError id="positions-error">{e.positions}</FieldError>
        </fieldset>
      </Section>

      <Section title="School and team" description={forConsultant ? undefined : "School is needed if you're under 18."}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="School" htmlFor="school" error={e.school}>
            <Input id="school" name="school" maxLength={100} defaultValue={defaults.school ?? ""} />
          </Field>
          <Field label="Year finishing school (class of)" htmlFor="schoolFinishYear" error={e.schoolFinishYear} hint="The year of Year 12. Leave blank if finished.">
            <Input id="schoolFinishYear" name="schoolFinishYear" type="number" inputMode="numeric" placeholder="e.g. 2028" defaultValue={defaults.schoolFinishYear ?? ""} />
          </Field>
          <Field label="Current club or team(s)" htmlFor="team" error={e.team} className="sm:col-span-2" hint="e.g. Parramatta Wildcats U18, NBL1 East">
            <Input id="team" name="team" maxLength={120} defaultValue={defaults.team ?? ""} />
          </Field>
        </div>
      </Section>

      <Section title="Socials and highlights" description={`So ${forConsultant ? "you" : "your consultant"} can see ${their} game and how ${forConsultant ? "they present themselves" : "you present yourself"} to coaches and scouts.`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={optional("Instagram")} htmlFor="instagram" error={e.instagram} hint={`${forConsultant ? "Their" : "Your"} handle, or a link to the profile.`}>
            <Input id="instagram" name="instagram" autoComplete="off" autoCapitalize="none" placeholder="@handle" defaultValue={defaults.instagram ? `@${defaults.instagram}` : ""} />
          </Field>
          <Field label={optional("X (Twitter)")} htmlFor="xHandle" error={e.xHandle} hint={`${forConsultant ? "Their" : "Your"} handle, or a link to the profile.`}>
            <Input id="xHandle" name="xHandle" autoComplete="off" autoCapitalize="none" placeholder="@handle" defaultValue={defaults.xHandle ? `@${defaults.xHandle}` : ""} />
          </Field>
          <Field label={optional("Highlights video")} htmlFor="highlightsUrl" error={e.highlightsUrl} className="sm:col-span-2" hint="A link to a highlights reel or game tape – YouTube, Hudl or similar.">
            <Input id="highlightsUrl" name="highlightsUrl" type="url" inputMode="url" placeholder="https://" defaultValue={defaults.highlightsUrl ?? ""} />
          </Field>
        </div>
      </Section>

      <Section
        title="Parent or guardian"
        description={`${forConsultant ? "For" : "Needed for"} players under 18: someone we can contact about trials, travel and anything that needs a parent's OK.`}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Parent or guardian's name" htmlFor="guardianName" error={e.guardianName}>
            <Input id="guardianName" name="guardianName" autoComplete="off" maxLength={80} defaultValue={defaults.guardianName ?? ""} />
          </Field>
          <Field label="Parent or guardian's mobile" htmlFor="guardianPhone" error={e.guardianPhone}>
            <Input id="guardianPhone" name="guardianPhone" type="tel" inputMode="tel" autoComplete="off" defaultValue={defaults.guardianPhone ? formatPhone(defaults.guardianPhone) : ""} />
          </Field>
          <Field label="Parent or guardian's email" htmlFor="guardianEmail" error={e.guardianEmail}>
            <Input id="guardianEmail" name="guardianEmail" type="email" autoComplete="off" defaultValue={defaults.guardianEmail ?? ""} />
          </Field>
        </div>
      </Section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <FormMessage state={state} />
        <div className="flex justify-end gap-2">
          {welcome ? null : (
            <ButtonLink href={cancelHref} variant="ghost">
              Cancel
            </ButtonLink>
          )}
          <SubmitButton pending={pending} size="lg">
            {welcome ? "Save and continue" : "Save"}
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
