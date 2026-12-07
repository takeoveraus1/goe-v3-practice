"use client";

import { useState } from "react";
import { addSession, updateSession } from "@/app/actions/schedule";
import { FormFooter, Section } from "@/components/v3/forms/form-bits";
import { Field, Input, Select } from "@/components/ui/field";
import { MAX_REPEAT_WEEKS, SESSION_TYPE_META } from "@/config/schedule";
import { SESSION_TYPES, type SessionType } from "@/db/schema";
import { formatDate } from "@/lib/dates";
import { fromMinutes, toMinutes } from "@/lib/schedule/time";
import { useFormAction } from "@/lib/use-form-action";
import { ChoiceChips } from "./choice-chips";

export interface SessionFormBlock {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  categories: Array<{ id: string; name: string }>;
}

export interface SessionDefaults {
  date: string;
  startTime: string;
  endTime: string;
  type: SessionType;
  title: string | null;
  plannedCategoryIds: string[];
}

const TYPE_CHECKED: Record<SessionType, string> = {
  workout: "peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent",
  training: "peer-checked:border-good peer-checked:bg-good-soft peer-checked:text-good",
  game: "peer-checked:border-warn peer-checked:bg-warn-soft peer-checked:text-warn",
};

const TITLE_PLACEHOLDER: Record<SessionType, string> = {
  workout: "e.g. Lower body, Conditioning",
  training: "e.g. Team practice, Shooting session",
  game: "e.g. vs Eagles (away)",
};

/** Add a session to the week, or change one. Built for a phone: few fields, big targets. */
export function SessionForm({
  athleteId,
  sessionId,
  blocks,
  defaults,
  cancelHref,
  managed = false,
}: {
  athleteId: string;
  sessionId?: string;
  blocks: SessionFormBlock[];
  defaults: SessionDefaults;
  cancelHref: string;
  /** A consultant filling in the week for a player they manage (no reminders). */
  managed?: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(sessionId ? updateSession : addSession);
  const e = state.fieldErrors ?? {};
  const [type, setType] = useState<SessionType>(defaults.type);
  const [date, setDate] = useState(defaults.date);
  const [startTime, setStartTime] = useState(defaults.startTime);
  const [endTime, setEndTime] = useState(defaults.endTime);
  const block = blocks.find((b) => b.startDate <= date && date <= b.endDate) ?? null;

  // Moving the start time keeps the session the same length.
  function changeStart(next: string) {
    if (/^\d{2}:\d{2}$/.test(next) && /^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime)) {
      const length = Math.max(toMinutes(endTime) - toMinutes(startTime), 15);
      setEndTime(fromMinutes(toMinutes(next) + length));
    }
    setStartTime(next);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="athleteId" value={athleteId} />
      {sessionId ? <input type="hidden" name="sessionId" value={sessionId} /> : null}
      <Section title={sessionId ? "Session details" : "What's on?"}>
        <div className="space-y-5">
          <ChoiceChips
            name="type"
            legend="Type"
            columns={3}
            value={type}
            onChange={(v) => setType(v as SessionType)}
            error={e.type}
            choices={SESSION_TYPES.map((t) => ({ value: t, label: SESSION_TYPE_META[t].label, checked: TYPE_CHECKED[t] }))}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Day" htmlFor="date" error={e.date}>
              <Input id="date" name="date" type="date" required value={date} onChange={(ev) => setDate(ev.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:col-span-2">
              <Field label="Starts" htmlFor="startTime" error={e.startTime}>
                <Input id="startTime" name="startTime" type="time" step={300} required value={startTime} onChange={(ev) => changeStart(ev.target.value)} />
              </Field>
              <Field label="Ends" htmlFor="endTime" error={e.endTime}>
                <Input id="endTime" name="endTime" type="time" step={300} required value={endTime} onChange={(ev) => setEndTime(ev.target.value)} />
              </Field>
            </div>
          </div>

          <Field label="Name" htmlFor="title" hint="Optional." error={e.title}>
            <Input id="title" name="title" maxLength={60} defaultValue={defaults.title ?? ""} placeholder={TITLE_PLACEHOLDER[type]} />
          </Field>

          {block && block.categories.length > 0 ? (
            // Remount when the day moves into a different block.
            <ChoiceChips
              key={block.id}
              name="plannedCategoryIds"
              legend="Focus areas"
              hint={
                managed
                  ? `Optional. Which ${block.name} focus areas will this work on?`
                  : `Optional. Which of your ${block.name} focus areas will this work on? Your reminder will mention them.`
              }
              multiple
              defaultValues={defaults.plannedCategoryIds}
              choices={block.categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          ) : (
            <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-3">
              {date ? `${formatDate(date, { weekday: "short", day: "numeric", month: "short" })} isn't inside a training block, so there are no focus areas to pick.` : null}
            </p>
          )}

          {!sessionId ? (
            <Field label="Repeat" htmlFor="repeatWeeks" error={e.repeatWeeks} hint="Handy for regular practices – each week gets its own session to log.">
              <Select id="repeatWeeks" name="repeatWeeks" defaultValue="0">
                <option value="0">Just this once</option>
                {Array.from({ length: MAX_REPEAT_WEEKS }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    Same day and time for the next {n} week{n === 1 ? "" : "s"}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
        </div>
      </Section>
      <FormFooter state={state} pending={pending} cancelHref={cancelHref} submitLabel={sessionId ? "Save changes" : managed ? "Add to their week" : "Add to my week"} />
    </form>
  );
}
