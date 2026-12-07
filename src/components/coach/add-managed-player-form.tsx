"use client";

import { addManagedPlayer } from "@/app/actions/managed";
import { Field, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { TIERS, TIER_META, formatPrice } from "@/config/tiers";
import { useFormAction } from "@/lib/use-form-action";

/** A player the consultant looks after themselves: just a name and a plan, no email. */
export function AddManagedPlayerForm() {
  const { state, onSubmit, pending } = useFormAction(addManagedPlayer);
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
      <Field label="Player's name" htmlFor="managed-name" error={e.name} className="sm:flex-1">
        <Input id="managed-name" name="name" autoComplete="off" required maxLength={80} placeholder="e.g. Casey Nguyen" />
      </Field>
      <Field label="Their plan" htmlFor="managed-tier" error={e.tier} className="sm:w-72">
        <Select id="managed-tier" name="tier" defaultValue="goe_directed">
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {TIER_META[t].name} – {formatPrice(t)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="sm:pt-[1.625rem]">
        <SubmitButton pending={pending} pendingLabel="Adding…" className="w-full sm:w-auto">
          Add player
        </SubmitButton>
      </div>
      {state.error && !Object.keys(e).length ? <FormMessage state={state} /> : null}
    </form>
  );
}
