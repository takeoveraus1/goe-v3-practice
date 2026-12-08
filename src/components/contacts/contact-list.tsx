"use client";

import { ChevronRight, Mail, Phone, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Input, Select } from "@/components/ui/field";
import { contactCount, socialHref, telHref } from "@/lib/contacts";
import type { ContactItem } from "@/lib/contacts-data";
import { formatDate } from "@/lib/dates";

type Sort = "name" | "newest" | "lastContact";

const SORTS: { key: Sort; label: string }[] = [
  { key: "name", label: "Name (A–Z)" },
  { key: "newest", label: "Newest first" },
  { key: "lastContact", label: "Last contact" },
];

const shortDate = (iso: string) => formatDate(iso, { day: "numeric", month: "short", year: "numeric" });
const link = "text-practice underline-offset-2 hover:underline";

function Social({ value }: { value: string }) {
  const href = socialHref(value);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={link}>
      {value}
    </a>
  ) : (
    <>{value}</>
  );
}

/** Who they are, in a line: "Head coach · Example University · NCAA D1". */
const roleLine = (c: ContactItem) => [c.role, c.organization, c.level].filter(Boolean).join(" · ");

/**
 * A player's contacts: searchable and sortable. A table on wider screens; one
 * card per contact on phones. Each name opens that contact.
 */
export function ContactList({ contacts, base }: { contacts: ContactItem[]; base: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const q = query.trim().toLowerCase();

  const shown = useMemo(() => {
    const matching = q
      ? contacts.filter((c) =>
          [c.name, c.role, c.organization, c.level, c.email, c.phone, c.social, c.howMet, c.nextStep, c.notes].some((v) => v?.toLowerCase().includes(q)),
        )
      : contacts;
    if (sort === "name") return matching;
    return [...matching].sort((a, b) =>
      sort === "newest" ? b.createdAt - a.createdAt : (b.lastContact ?? "").localeCompare(a.lastContact ?? "") || a.name.localeCompare(b.name),
    );
  }, [contacts, q, sort]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names, teams, emails…" aria-label="Search contacts" className="pl-9" />
        </div>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by" className="sm:w-44">
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </Select>
        <p className="text-sm text-ink-3 sm:ml-auto" aria-live="polite">
          {q ? `Showing ${shown.length} of ${contactCount(contacts.length)}` : contactCount(contacts.length)}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-3">Nobody matches “{query.trim()}”.</p>
      ) : (
        <>
          {/* Wider screens: a table. */}
          <div className="hidden overflow-x-auto rounded-xl border border-line sm:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-surface-2">
                <tr>
                  {["Name", "Team / school", "Email and phone", "Last contact", "Next step"].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap border-b border-line px-3 py-2 font-semibold text-ink-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id} className="border-b border-line align-top last:border-0 hover:bg-surface-2/50">
                    <td className="px-3 py-2.5">
                      <Link href={`${base}/${c.id}`} className="font-medium text-ink hover:text-practice hover:underline">
                        {c.name}
                      </Link>
                      {c.role ? <p className="text-xs text-ink-3">{c.role}</p> : null}
                    </td>
                    <td className="px-3 py-2.5 text-ink">
                      {c.organization}
                      {c.level ? <p className="text-xs text-ink-3">{c.level}</p> : null}
                    </td>
                    <td className="px-3 py-2.5">
                      {c.email ? (
                        <a href={`mailto:${c.email}`} className={`${link} block whitespace-nowrap`}>
                          {c.email}
                        </a>
                      ) : null}
                      {c.phone ? (
                        <a href={telHref(c.phone)} className={`${link} block whitespace-nowrap`}>
                          {c.phone}
                        </a>
                      ) : null}
                      {c.social ? (
                        <p className="text-xs text-ink-3">
                          <Social value={c.social} />
                        </p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink-2">{c.lastContact ? shortDate(c.lastContact) : <span className="text-ink-3">–</span>}</td>
                    <td className="px-3 py-2.5 text-ink-2">{c.nextStep ?? <span className="text-ink-3">–</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: a card each. */}
          <ul className="space-y-2 sm:hidden">
            {shown.map((c) => (
              <li key={c.id} className="rounded-xl border border-line p-3">
                <Link href={`${base}/${c.id}`} className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{c.name}</span>
                    {roleLine(c) ? <span className="block text-sm text-ink-3">{roleLine(c)}</span> : null}
                  </span>
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
                </Link>
                {c.email || c.phone ? (
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {c.email ? (
                      <a href={`mailto:${c.email}`} className={`${link} inline-flex min-w-0 items-center gap-1.5 break-all`}>
                        <Mail className="size-3.5 shrink-0" aria-hidden />
                        {c.email}
                      </a>
                    ) : null}
                    {c.phone ? (
                      <a href={telHref(c.phone)} className={`${link} inline-flex items-center gap-1.5`}>
                        <Phone className="size-3.5 shrink-0" aria-hidden />
                        {c.phone}
                      </a>
                    ) : null}
                  </div>
                ) : null}
                {c.nextStep || c.lastContact ? (
                  <p className="mt-2 text-xs text-ink-3">
                    {c.nextStep ? <>Next: {c.nextStep}</> : null}
                    {c.nextStep && c.lastContact ? " · " : null}
                    {c.lastContact ? <>Last contact {shortDate(c.lastContact)}</> : null}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
