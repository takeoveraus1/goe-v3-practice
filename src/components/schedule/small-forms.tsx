"use client";

import { Copy, Trash2 } from "lucide-react";
import { copyLastWeek, deleteSession } from "@/app/actions/schedule";
import { saveMobileNumber } from "@/app/actions/reminders";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";

export function CopyLastWeekButton({ athleteId, weekStart, count, primary = false }: { athleteId: string; weekStart: string; count: number; primary?: boolean }) {
  return (
    <form action={copyLastWeek}>
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="weekStart" value={weekStart} />
      <Button type="submit" variant={primary ? "primary" : "secondary"} size={primary ? "md" : "sm"}>
        <Copy className="size-4" aria-hidden />
        Copy last week ({count} session{count === 1 ? "" : "s"})
      </Button>
    </form>
  );
}

export function DeleteSessionButtons({ sessionId, repeats }: { sessionId: string; repeats: boolean }) {
  const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-bad hover:bg-bad-soft";
  return (
    <form
      action={deleteSession}
      className="flex flex-wrap gap-2"
      onSubmit={(ev) => {
        const following = (ev.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "following";
        if (!window.confirm(following ? "Delete this session and the same session in the following weeks?" : "Delete this session?")) ev.preventDefault();
      }}
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <button type="submit" name="scope" value="one" className={btn}>
        <Trash2 className="size-4" aria-hidden />
        Delete session
      </button>
      {repeats ? (
        <button type="submit" name="scope" value="following" className={btn}>
          <Trash2 className="size-4" aria-hidden />
          Delete this and the following weeks
        </button>
      ) : null}
    </form>
  );
}

/** The mobile number reminder texts go to. */
export function MobileNumberForm({ phone, compact = false }: { phone: string | null; compact?: boolean }) {
  const { state, onSubmit, pending } = useFormAction(saveMobileNumber);
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className={compact ? "flex flex-col gap-2 sm:flex-row sm:items-start" : "space-y-4"} noValidate>
      <Field label="Mobile number" htmlFor="phone" error={e.phone} className={compact ? "flex-1" : undefined}>
        <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={phone ?? ""} placeholder="0412 345 678" required />
      </Field>
      <div className={compact ? "sm:pt-7" : "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end"}>
        {compact ? null : <FormMessage state={state} />}
        <SubmitButton pending={pending} size={compact ? "md" : "lg"}>
          Save
        </SubmitButton>
      </div>
      {compact && state.success ? <FormMessage state={state} /> : null}
    </form>
  );
}
