"use client";

import { setAthleteTier } from "@/app/actions/tiers";
import { Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { TIERS, TIER_META, formatPrice, type Tier } from "@/config/tiers";
import { useFormAction } from "@/lib/use-form-action";

/** For the coach: which plan this player is on, and a way to change it. */
export function ChangePlanForm({ athleteId, tier }: { athleteId: string; tier: Tier }) {
  const { state, onSubmit, pending } = useFormAction(setAthleteTier);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="athleteId" value={athleteId} />
      <label htmlFor="tier" className="text-sm text-ink-3">
        Plan
      </label>
      <div className="w-full sm:w-72">
        <Select id="tier" name="tier" defaultValue={tier}>
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {TIER_META[t].name} – {formatPrice(t)}
            </option>
          ))}
        </Select>
      </div>
      <SubmitButton pending={pending} size="sm" variant="secondary">
        Change plan
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
