"use client";

import { deleteMyAccount } from "@/app/actions/account";
import { Field, FieldError, Input } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";

export function DeleteAccountForm() {
  const { state, onSubmit, pending } = useFormAction(deleteMyAccount);
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Your password" htmlFor="password" error={e.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="sm:max-w-xs" />
      </Field>
      <div>
        <label className="flex items-start gap-2 text-sm text-ink-2">
          <input type="checkbox" name="confirm" className="mt-0.5 size-4" aria-describedby={e.confirm ? "confirm-error" : undefined} />
          I understand my account and everything in it will be deleted for good.
        </label>
        <FieldError id="confirm-error">{e.confirm}</FieldError>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} variant="danger" className="border border-bad/40" pendingLabel="Deleting…">
        Delete my account
      </SubmitButton>
    </form>
  );
}
