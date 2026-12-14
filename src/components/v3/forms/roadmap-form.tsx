"use client";

import { useState } from "react";
import { saveV3Roadmap } from "@/app/actions/v3";
import { Field, FieldError, Input, Select } from "@/components/ui/field";
import { V3_AIM_YEARS_MAX, V3_AIM_YEARS_MIN, V3_MAX_MILESTONES } from "@/config/v3";
import { useFormAction } from "@/lib/use-form-action";
import { AddRowButton, FormFooter, rowKey, RowControls, Section } from "./form-bits";

interface MilestoneRow {
  key: string;
  date: string;
  title: string;
  detail: string;
  pressing: boolean;
}

const emptyRow = (): MilestoneRow => ({ key: rowKey(), date: "", title: "", detail: "", pressing: false });

/**
 * Pathways, filled in by the consultant: where the player is aiming to be in
 * ~3 years (team and role), and the stages of the next 6–12 months that get
 * them there – shown on the Pathways page as a flowchart.
 */
export function V3RoadmapForm({
  athleteId,
  aim,
  thisYear,
  defaults,
  cancelHref,
}: {
  athleteId: string;
  aim: { team: string | null; role: string | null; year: number | null };
  thisYear: number;
  defaults: Array<{ date: string; title: string; detail: string | null; pressing: boolean }>;
  cancelHref: string;
}) {
  const { state, onSubmit, pending } = useFormAction(saveV3Roadmap);
  // It's a 3-year roadmap, so the years start three years from now.
  const firstYear = thisYear + V3_AIM_YEARS_MIN;
  const e = state.fieldErrors ?? {};
  const [rows, setRows] = useState<MilestoneRow[]>(() => {
    const initial = defaults.map((m) => ({ key: rowKey(), date: m.date, title: m.title, detail: m.detail ?? "", pressing: m.pressing }));
    return initial.length ? initial : [emptyRow()];
  });
  const update = (i: number, patch: Partial<MilestoneRow>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="athleteId" value={athleteId} />
      <Section title="In about 3 years" description="Which team is the player aiming to be on, and what role do they want in that team?">
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_160px]">
          <Field label="Team" htmlFor="aimTeam" error={e.aimTeam} hint="e.g. a US college program, NBL1 East, the state team">
            <Input id="aimTeam" name="aimTeam" defaultValue={aim.team ?? ""} maxLength={100} />
          </Field>
          <Field label="Role in that team" htmlFor="aimRole" error={e.aimRole} hint="e.g. starting point guard, sixth man, defensive stopper">
            <Input id="aimRole" name="aimRole" defaultValue={aim.role ?? ""} maxLength={100} />
          </Field>
          <Field label="By" htmlFor="aimYear" error={e.aimYear}>
            <Select id="aimYear" name="aimYear" defaultValue={String(aim.year && aim.year >= firstYear ? aim.year : firstYear)}>
              {Array.from({ length: V3_AIM_YEARS_MAX - V3_AIM_YEARS_MIN + 1 }, (_, i) => firstYear + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>
      <Section
        title="The road there – the next 6–12 months"
        description="Each stage, in date order: what they're preparing for, tournaments, teams to play for or try out for. Tick the stage the most pressing goal is about – it's highlighted on the Pathways page, with the action steps under it."
      >
        <div className="space-y-3">
          {rows.map((m, i) => (
            <div key={m.key} className="flex items-start gap-2 rounded-xl border border-line bg-surface-2/40 p-3">
              <div className="grid flex-1 gap-2 sm:grid-cols-[170px_1fr]">
                <div>
                  <Input name={`milestone.${i}.date`} type="date" aria-label={`Stage ${i + 1} date`} value={m.date} onChange={(ev) => update(i, { date: ev.target.value })} />
                  <FieldError>{e[`milestone.${i}.date`]}</FieldError>
                </div>
                <div>
                  <Input
                    name={`milestone.${i}.title`}
                    aria-label={`Stage ${i + 1}`}
                    placeholder="e.g. Preparing for the U20 trials"
                    value={m.title}
                    maxLength={100}
                    onChange={(ev) => update(i, { title: ev.target.value })}
                  />
                  <FieldError>{e[`milestone.${i}.title`]}</FieldError>
                </div>
                <div className="sm:col-span-2">
                  <Input
                    name={`milestone.${i}.detail`}
                    aria-label={`Stage ${i + 1} details`}
                    placeholder="Details (optional)"
                    value={m.detail}
                    maxLength={300}
                    onChange={(ev) => update(i, { detail: ev.target.value })}
                  />
                  <FieldError>{e[`milestone.${i}.detail`]}</FieldError>
                </div>
                <label className="flex items-center gap-2 text-sm text-ink-2 sm:col-span-2">
                  <input
                    type="checkbox"
                    name="pressingMilestone"
                    value={i}
                    checked={m.pressing}
                    // Only one stage can be the most pressing.
                    onChange={(ev) => setRows((r) => r.map((row, j) => ({ ...row, pressing: j === i ? ev.target.checked : false })))}
                    className="size-4 accent-[var(--color-accent-fill)]"
                  />
                  The most pressing goal is about this stage
                </label>
              </div>
              <RowControls label={`stage ${i + 1}`} onRemove={() => setRows((r) => r.filter((_, j) => j !== i))} />
            </div>
          ))}
          <FieldError>{e.milestones}</FieldError>
          <AddRowButton disabled={rows.length >= V3_MAX_MILESTONES} onClick={() => setRows((r) => [...r, emptyRow()])}>
            Add a stage
          </AddRowButton>
        </div>
      </Section>
      <FormFooter state={state} pending={pending} cancelHref={cancelHref} submitLabel="Save roadmap" />
    </form>
  );
}
