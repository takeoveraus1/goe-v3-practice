"use client";

import { Copy, Mail, MessageSquareText, Trash2 } from "lucide-react";
import { useState } from "react";
import { copyLastWeek, deleteSession } from "@/app/actions/schedule";
import { saveReminderSettings, stopReminders } from "@/app/actions/reminders";
import { Section } from "@/components/v3/forms/form-bits";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Input } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { REMINDER_MODE_META } from "@/config/schedule";
import { REMINDER_MODES, type ReminderMode } from "@/db/schema";
import { cn } from "@/lib/cn";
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

const OPTION =
  "block cursor-pointer rounded-xl border border-line-strong bg-surface-2 px-4 py-3 transition-colors hover:border-ink-3 peer-checked:border-accent peer-checked:bg-accent-soft peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent";

/** When (after each session / end of day / off) and how (email, text, both). */
export function ReminderSettingsForm({
  mode,
  emailOn,
  smsOn,
  email,
  phone,
}: {
  mode: ReminderMode;
  emailOn: boolean;
  smsOn: boolean;
  email: string;
  /** Formatted for display, e.g. "+61 412 345 678". */
  phone: string | null;
}) {
  const { state, onSubmit, pending } = useFormAction(saveReminderSettings);
  const e = state.fieldErrors ?? {};
  const [texts, setTexts] = useState(smsOn);
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Section title="When">
        <fieldset className="space-y-2">
          <legend className="sr-only">When would you like to be reminded?</legend>
          {REMINDER_MODES.map((m) => (
            <label key={m} className="relative block">
              <input type="radio" name="mode" value={m} defaultChecked={mode === m} className="peer sr-only" />
              <span className={OPTION}>
                <span className="block text-sm font-medium text-ink">
                  {REMINDER_MODE_META[m].label}
                  {m === "per_session" ? <span className="ml-2 text-xs font-normal text-ink-3">(default)</span> : null}
                </span>
                <span className="mt-0.5 block text-xs text-ink-3">{REMINDER_MODE_META[m].description}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </Section>

      <Section title="How">
        <fieldset className="space-y-2" aria-describedby={e.channels ? "channels-error" : undefined}>
          <legend className="sr-only">How would you like to be reminded?</legend>
          <label className="relative block">
            <input type="checkbox" name="email" defaultChecked={emailOn} className="peer sr-only" />
            <span className={cn(OPTION, "flex items-center gap-3")}>
              <Mail className="size-5 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">Email</span>
                <span className="block truncate text-xs text-ink-3">To {email}</span>
              </span>
            </span>
          </label>
          <label className="relative block">
            <input type="checkbox" name="sms" checked={texts} onChange={(ev) => setTexts(ev.target.checked)} className="peer sr-only" />
            <span className={cn(OPTION, "flex items-center gap-3")}>
              <MessageSquareText className="size-5 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">Text message</span>
                <span className="block text-xs text-ink-3">To your mobile</span>
              </span>
            </span>
          </label>
          <FieldError id="channels-error">{e.channels}</FieldError>
        </fieldset>
        <Field label="Mobile number" htmlFor="phone" error={e.phone} hint={texts ? "Texts go to this number." : "Only needed for texts."} className="mt-4">
          <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={phone ?? ""} placeholder="0412 345 678" required={texts} />
        </Field>
      </Section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <FormMessage state={state} />
        <SubmitButton pending={pending} size="lg">
          Save
        </SubmitButton>
      </div>
    </form>
  );
}

export function StopRemindersForm({ athleteId, token, channel, label }: { athleteId: string; token: string; channel: string | null; label: string }) {
  const { state, onSubmit, pending } = useFormAction(stopReminders);
  if (state.success) return <FormMessage state={state} />;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="a" value={athleteId} />
      <input type="hidden" name="t" value={token} />
      {channel ? <input type="hidden" name="c" value={channel} /> : null}
      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg" className="w-full">
        {label}
      </SubmitButton>
    </form>
  );
}
