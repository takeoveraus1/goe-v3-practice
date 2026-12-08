"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import type { FormState } from "@/lib/form-state";
import { useFormAction } from "@/lib/use-form-action";

/** A button that asks before it does anything that can't be undone. */
export function ConfirmButton({
  action,
  fields,
  label,
  ariaLabel,
  question,
  yesLabel,
  pendingLabel,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string>;
  label: string;
  ariaLabel?: string;
  question: string;
  yesLabel: string;
  pendingLabel: string;
}) {
  const [asking, setAsking] = useState(false);
  const { state, onSubmit, pending } = useFormAction(action);
  if (state.success) return <FormMessage state={state} />;
  if (!asking) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(true)} aria-label={ariaLabel}>
        <Trash2 className="size-4" aria-hidden />
        {label}
      </Button>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <span className="text-sm text-ink-2">{question}</span>
      <SubmitButton pending={pending} pendingLabel={pendingLabel} size="sm" variant="danger">
        {yesLabel}
      </SubmitButton>
      <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(false)}>
        Keep it
      </Button>
      {state.error ? <FormMessage state={state} /> : null}
    </form>
  );
}
