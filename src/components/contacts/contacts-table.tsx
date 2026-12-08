"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/field";
import type { PreviewSheet } from "@/config/files";
import { cn } from "@/lib/cn";
import { CellText } from "./linked-text";

/**
 * A spreadsheet shown on the platform: every sheet, searchable. A table on wider
 * screens; one card per contact on phones.
 */
export function ContactsTable({ sheets }: { sheets: PreviewSheet[] }) {
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const sheet = sheets[Math.min(active, sheets.length - 1)];
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => (q ? sheet.rows.filter((r) => r.some((c) => c.toLowerCase().includes(q))) : sheet.rows), [sheet, q]);
  const noun = sheet.rows.length === 1 ? "row" : "rows";

  return (
    <div className="space-y-3">
      {sheets.length > 1 ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sheets">
          {sheets.map((s, i) => (
            <button
              key={`${s.name}-${i}`}
              type="button"
              onClick={() => {
                setActive(i);
                setQuery("");
              }}
              aria-pressed={i === active}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                i === active ? "border-accent bg-accent-soft text-accent" : "border-line-strong bg-surface-2 text-ink-2 hover:border-ink-3",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      ) : null}

      {sheet.rows.length > 0 ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names, teams, emails…" aria-label="Search this list" className="pl-9" />
          </div>
          <p className="text-sm text-ink-3" aria-live="polite">
            {q ? `Showing ${rows.length} of ${sheet.rows.length} ${noun}` : `${sheet.rows.length} ${noun}`}
          </p>
        </div>
      ) : null}

      {sheet.rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-3">This sheet is empty.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-3">Nothing matches “{query.trim()}”.</p>
      ) : (
        <>
          {/* Wider screens: the sheet as a table. */}
          <div className="hidden max-h-[70vh] overflow-auto rounded-xl border border-line sm:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 bg-surface-2">
                <tr>
                  {sheet.headers.map((h, i) => (
                    <th key={i} scope="col" className="whitespace-nowrap border-b border-line px-3 py-2 font-semibold text-ink-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                    {row.map((cell, c) => (
                      <td key={c} className={cn("px-3 py-2 align-top text-ink", c === 0 && "font-medium")}>
                        <CellText value={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one card per row. */}
          <ul className="space-y-2 sm:hidden">
            {rows.map((row, r) => {
              const titleAt = row.findIndex((c) => c !== "");
              return (
                <li key={r} className="rounded-xl border border-line bg-surface-2/40 p-3">
                  <p className="font-semibold text-ink">
                    <CellText value={row[titleAt] ?? ""} />
                  </p>
                  <dl className="mt-1.5 space-y-1">
                    {row.map((cell, c) =>
                      c === titleAt || !cell ? null : (
                        <div key={c} className="grid grid-cols-[7rem_1fr] gap-2 text-sm">
                          <dt className="truncate text-ink-3">{sheet.headers[c]}</dt>
                          <dd className="min-w-0 break-words text-ink">
                            <CellText value={cell} />
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {sheet.totalRows > sheet.rows.length ? (
        <p className="text-xs text-ink-3">
          Showing the first {sheet.rows.length.toLocaleString("en-AU")} of {sheet.totalRows.toLocaleString("en-AU")} rows. Download the file to see the rest.
        </p>
      ) : null}
    </div>
  );
}
