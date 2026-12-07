"use client";

import { removeManagedPlayer } from "@/app/actions/managed";
import { FieldError } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";

/** Removes a player the consultant added themselves, and everything in their plan. */
export function RemoveManagedPlayer({ athleteId, name }: { athleteId: string; name: string }) {
  const { state, onSubmit, pending } = useFormAction(removeManagedPlayer);
  const e = state.fieldErrors ?? {};
  return (
    <section aria-labelledby="remove-player" className="mt-10 rounded-2xl border border-bad/30 bg-surface p-5">
      <h2 id="remove-player" className="font-semibold">
        Remove {name}
      </h2>
      <p className="mt-1 text-sm text-ink-3">Deletes this player and everything in their plan for good: blocks, sessions, check-ins, goals and roadmap.</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
        <input type="hidden" name="athleteId" value={athleteId} />
        <div>
          <label className="flex items-start gap-2 text-sm text-ink-2">
            <input type="checkbox" name="confirm" className="mt-0.5 size-4" aria-describedby={e.confirm ? "remove-confirm-error" : undefined} />
            I understand {name} and everything in their plan will be deleted for good.
          </label>
          <FieldError id="remove-confirm-error">{e.confirm}</FieldError>
        </div>
        {!e.confirm ? <FormMessage state={state} /> : null}
        <SubmitButton pending={pending} variant="danger" className="border border-bad/40" pendingLabel="Removing…">
          Remove player
        </SubmitButton>
      </form>
    </section>
  );
}
