"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { logSession } from "@/app/actions/schedule";
import { FormFooter, Section } from "@/components/v3/forms/form-bits";
import { Field, FieldError, Textarea } from "@/components/ui/field";
import { CONFIDENCE_LABELS, FEELING_LABELS, MAX_HOURS_PER_AREA, NOTES_PROMPT } from "@/config/schedule";
import { formatHours, roundToQuarter } from "@/lib/schedule/time";
import { useFormAction } from "@/lib/use-form-action";
import { ChoiceChips } from "./choice-chips";

export interface LogDefaults {
  completed: boolean;
  howItWent: string | null;
  feeling: number | null;
  confidence: number | null;
  notes: string | null;
}

const STEP = 0.25;

function HoursStepper({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string }) {
  const n = Number(value) || 0;
  const bump = (delta: number) => onChange(String(Math.min(Math.max(roundToQuarter(n + delta), 0), MAX_HOURS_PER_AREA)));
  const btn =
    "flex size-11 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface-2 text-ink-2 hover:border-ink-3 hover:text-ink disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="rounded-xl border border-line bg-surface-2/50 p-3">
      <div className="flex items-center gap-3">
        <label htmlFor={id} className="min-w-0 flex-1 text-sm font-medium">
          {label}
          <span className="mt-0.5 block text-xs font-normal text-ink-3">{n > 0 ? formatHours(n) : "None"}</span>
        </label>
        <button type="button" className={btn} onClick={() => bump(-STEP)} disabled={n <= 0} aria-label={`15 minutes less on ${label}`}>
          <Minus className="size-4" aria-hidden />
        </button>
        <input
          id={id}
          name={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_HOURS_PER_AREA}
          step={STEP}
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 w-16 rounded-lg border border-line-strong bg-surface-2 text-center text-base font-semibold tabular text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
        <button type="button" className={btn} onClick={() => bump(STEP)} disabled={n >= MAX_HOURS_PER_AREA} aria-label={`15 minutes more on ${label}`}>
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** Log a session: hours on each focus area, then a quick journal. */
export function LogForm({
  sessionId,
  categories,
  initialHours,
  lengthHours,
  defaults,
  cancelHref,
}: {
  sessionId: string;
  categories: Array<{ id: string; name: string }>;
  initialHours: Record<string, number>;
  lengthHours: number;
  defaults: LogDefaults | null;
  cancelHref: string;
}) {
  const { state, onSubmit, pending } = useFormAction(logSession);
  const e = state.fieldErrors ?? {};
  const [completed, setCompleted] = useState(defaults ? (defaults.completed ? "yes" : "no") : "yes");
  const [hours, setHours] = useState<Record<string, string>>(() =>
    Object.fromEntries(categories.map((c) => [c.id, String(initialHours[c.id] ?? 0)])),
  );
  const total = Object.values(hours).reduce((sum, v) => sum + (Number(v) || 0), 0);

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <Section title={defaults ? "Your log" : "Log this session"}>
        <div className="space-y-5">
          <ChoiceChips
            name="completed"
            legend="Did it happen?"
            columns={2}
            value={completed}
            onChange={setCompleted}
            error={e.completed}
            choices={[
              { value: "yes", label: "Yes, done", checked: "peer-checked:border-good peer-checked:bg-good-soft peer-checked:text-good" },
              { value: "no", label: "It didn't happen", checked: "peer-checked:border-ink-2 peer-checked:bg-surface-3 peer-checked:text-ink" },
            ]}
          />

          {completed === "yes" ? (
            categories.length > 0 ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-ink-2">Hours on each focus area</legend>
                <p className="text-xs text-ink-3">
                  This session was {formatHours(lengthHours)}. Logged here: <span className="font-medium text-ink-2">{total > 0 ? formatHours(roundToQuarter(total)) : "nothing yet"}</span>.
                </p>
                <div className="space-y-2 pt-1">
                  {categories.map((c) => (
                    <HoursStepper
                      key={c.id}
                      id={`hours.${c.id}`}
                      label={c.name}
                      value={hours[c.id] ?? "0"}
                      onChange={(v) => setHours((h) => ({ ...h, [c.id]: v }))}
                      error={e[`hours.${c.id}`]}
                    />
                  ))}
                </div>
              </fieldset>
            ) : (
              <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-3">
                This session isn&apos;t inside a training block, so there are no focus areas to log hours against. You can still write about it below.
              </p>
            )
          ) : null}

          <Field label="How did it go?" htmlFor="howItWent" error={e.howItWent}>
            <Textarea
              id="howItWent"
              name="howItWent"
              rows={3}
              maxLength={2000}
              defaultValue={defaults?.howItWent ?? ""}
              placeholder={completed === "yes" ? "What went well? What was hard?" : "What got in the way?"}
            />
          </Field>

          <ChoiceChips
            name="feeling"
            legend="How did you feel?"
            columns={5}
            size="sm"
            defaultValue={defaults?.feeling ? String(defaults.feeling) : null}
            choices={FEELING_LABELS.map((label, i) => ({ value: String(i + 1), label }))}
          />
          <ChoiceChips
            name="confidence"
            legend="Confidence"
            columns={5}
            size="sm"
            defaultValue={defaults?.confidence ? String(defaults.confidence) : null}
            choices={CONFIDENCE_LABELS.map((label, i) => ({ value: String(i + 1), label }))}
          />

          <Field label={NOTES_PROMPT} htmlFor="notes" error={e.notes}>
            <Textarea id="notes" name="notes" rows={4} maxLength={4000} defaultValue={defaults?.notes ?? ""} placeholder="Anything else worth noting…" />
          </Field>
        </div>
      </Section>
      <FormFooter state={state} pending={pending} cancelHref={cancelHref} submitLabel={defaults ? "Update log" : "Save log"} />
    </form>
  );
}
