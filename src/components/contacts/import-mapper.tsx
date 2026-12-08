"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { importContacts } from "@/app/actions/contacts";
import { ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { Section } from "@/components/v3/forms/form-bits";
import { cn } from "@/lib/cn";
import { IMPORT_TARGETS, IMPORT_TARGET_LABEL, rowToContact, type ImportTarget } from "@/lib/contacts";
import { useFormAction } from "@/lib/use-form-action";

export interface SheetToImport {
  name: string;
  headers: string[];
  /** The first few rows, for examples and the preview. */
  sample: string[][];
  /** Rows that can be added (up to the limit kept from the file). */
  rowCount: number;
  /** Rows in the file itself. */
  totalRows: number;
  guess: ImportTarget[];
}

const rowWord = (n: number) => `${n.toLocaleString("en-AU")} row${n === 1 ? "" : "s"}`;

/**
 * Turning an uploaded spreadsheet into contacts: pick the sheet, check where each
 * column goes (we've guessed already), see how the first few will look, add them.
 */
export function ImportMapper({
  fileId,
  sheets,
  cancelHref,
  forConsultant,
}: {
  fileId: string;
  sheets: SheetToImport[];
  cancelHref: string;
  forConsultant: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(importContacts);
  const [active, setActive] = useState(0);
  const [mappings, setMappings] = useState(() => sheets.map((s) => s.guess));
  const sheet = sheets[active];
  const mapping = mappings[active];
  const preview = sheet.sample.map((row) => rowToContact(sheet.headers, row, mapping)).filter((c) => c !== null).slice(0, 3);
  const setTarget = (column: number, target: ImportTarget) =>
    setMappings((all) => all.map((m, s) => (s === active ? m.map((t, c) => (c === column ? target : t)) : m)));

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="fileId" value={fileId} />
      <input type="hidden" name="sheet" value={active} />

      {sheets.length > 1 ? (
        <Section title="Which sheet?" description="Add one sheet at a time. You can come back for the others.">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sheets">
            {sheets.map((s, i) => (
              <button
                key={`${s.name}-${i}`}
                type="button"
                onClick={() => setActive(i)}
                aria-pressed={i === active}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                  i === active ? "border-accent bg-accent-soft text-accent" : "border-line-strong bg-surface-2 text-ink-2 hover:border-ink-3",
                )}
              >
                {s.name} <span className="font-normal text-ink-3">({rowWord(s.rowCount)})</span>
              </button>
            ))}
          </div>
        </Section>
      ) : null}

      <Section
        title="Where each column goes"
        description="We've had a guess – change anything that's wrong. Columns that don't fit anywhere go into Notes, so nothing is lost."
      >
        <ul className="divide-y divide-line" key={active}>
          {sheet.headers.map((header, i) => {
            const examples = sheet.sample.map((r) => r[i]?.trim()).filter(Boolean).slice(0, 2);
            return (
              <li key={`${header}-${i}`} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto_14rem] sm:items-center sm:gap-4">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-ink">{header}</p>
                  <p className="truncate text-xs text-ink-3">{examples.length ? `e.g. ${examples.join(", ")}` : "Empty in the first rows"}</p>
                </div>
                <ArrowRight className="hidden size-4 text-ink-3 sm:block" aria-hidden />
                <Select name={`map-${i}`} value={mapping[i]} onChange={(e) => setTarget(i, e.target.value as ImportTarget)} aria-label={`Where “${header}” goes`}>
                  {IMPORT_TARGETS.map((t) => (
                    <option key={t} value={t}>
                      {IMPORT_TARGET_LABEL[t]}
                    </option>
                  ))}
                </Select>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="How they'll look" description={`The first ${preview.length === 1 ? "contact" : "few contacts"}, as they'll be saved.`}>
        {preview.length === 0 ? (
          <p className="text-sm text-ink-3">Nothing to show yet – set one column to “Name”.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-3" aria-label="Preview">
            {preview.map((c, i) => (
              <li key={i} className="min-w-0 rounded-xl border border-line p-3 text-sm">
                <p className="break-words font-medium text-ink">{c.name}</p>
                {[c.role, c.organization, c.level].some(Boolean) ? <p className="text-ink-3">{[c.role, c.organization, c.level].filter(Boolean).join(" · ")}</p> : null}
                {c.email ? <p className="break-all text-ink-2">{c.email}</p> : null}
                {c.phone ? <p className="text-ink-2">{c.phone}</p> : null}
                {c.notes ? <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-ink-3">{c.notes}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-3">
          {sheet.rowCount < sheet.totalRows
            ? `This sheet has ${rowWord(sheet.totalRows)} – the first ${rowWord(sheet.rowCount)} will be added.`
            : `This sheet has ${rowWord(sheet.rowCount)}.`}{" "}
          Anyone already in the list is left out.
        </p>
        <div className="flex shrink-0 justify-end gap-2">
          <ButtonLink href={cancelHref} variant="ghost">
            Not now
          </ButtonLink>
          <SubmitButton pending={pending} pendingLabel="Adding…" size="lg">
            {forConsultant ? "Add to their contacts" : "Add to my contacts"}
          </SubmitButton>
        </div>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
