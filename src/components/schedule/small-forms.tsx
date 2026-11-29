"use client";

import { Copy, Trash2 } from "lucide-react";
import { copyLastWeek, deleteSession } from "@/app/actions/schedule";
import { saveReminderMode, stopReminders } from "@/app/actions/reminders";
import { Button } from "@/components/ui/button";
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

export function ReminderModeForm({ mode }: { mode: ReminderMode }) {
  const { state, onSubmit, pending } = useFormAction(saveReminderMode);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="sr-only">How would you like to be reminded?</legend>
        {REMINDER_MODES.map((m) => (
          <label key={m} className="relative block">
            <input type="radio" name="mode" value={m} defaultChecked={mode === m} className="peer sr-only" />
            <span
              className={cn(
                "block cursor-pointer rounded-xl border border-line-strong bg-surface-2 px-4 py-3 transition-colors hover:border-ink-3",
                "peer-checked:border-accent peer-checked:bg-accent-soft",
                "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
              )}
            >
              <span className="block text-sm font-medium text-ink">
                {REMINDER_MODE_META[m].label}
                {m === "per_session" ? <span className="ml-2 text-xs font-normal text-ink-3">(default)</span> : null}
              </span>
              <span className="mt-0.5 block text-xs text-ink-3">{REMINDER_MODE_META[m].description}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <FormMessage state={state} />
        <SubmitButton pending={pending} size="lg">
          Save
        </SubmitButton>
      </div>
    </form>
  );
}

export function StopRemindersForm({ athleteId, token }: { athleteId: string; token: string }) {
  const { state, onSubmit, pending } = useFormAction(stopReminders);
  if (state.success) return <FormMessage state={state} />;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="a" value={athleteId} />
      <input type="hidden" name="t" value={token} />
      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg" className="w-full">
        Stop reminder emails
      </SubmitButton>
    </form>
  );
}
