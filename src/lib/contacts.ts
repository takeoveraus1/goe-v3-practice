/**
 * A player's contacts list: the fields, checking what's typed in, and turning an
 * uploaded spreadsheet into contacts. Pure – used by the browser (to preview an
 * import) and the server (which does the real thing).
 */
import { z } from "zod";
import type { FilePreview, PreviewSheet } from "@/config/files";
import { isIsoDate } from "./dates";

/** Most contacts one player can keep. */
export const MAX_CONTACTS = 2000;

/** The fields, in the same order (and with the same names) as our contacts template. */
export const CONTACT_FIELDS = [
  { key: "name", label: "Name", max: 120 },
  { key: "role", label: "Role", max: 80 },
  { key: "organization", label: "Team / school / program", max: 120 },
  { key: "level", label: "Level", max: 80 },
  { key: "email", label: "Email", max: 254 },
  { key: "phone", label: "Phone", max: 40 },
  { key: "social", label: "Instagram / X", max: 120 },
  { key: "howMet", label: "How you know them", max: 200 },
  { key: "lastContact", label: "Last contact", max: 10 },
  { key: "nextStep", label: "Next step", max: 200 },
  { key: "notes", label: "Notes", max: 2000 },
] as const;

export type ContactField = (typeof CONTACT_FIELDS)[number]["key"];
type OptionalField = Exclude<ContactField, "name">;

/** One contact as it's kept: a name, and everything else optional. */
export type ContactValues = { name: string } & { [K in OptionalField]: string | null };

const MAX = Object.fromEntries(CONTACT_FIELDS.map((f) => [f.key, f.max])) as Record<ContactField, number>;
export const FIELD_LABEL = Object.fromEntries(CONTACT_FIELDS.map((f) => [f.key, f.label])) as Record<ContactField, string>;

export const EMPTY_CONTACT: ContactValues = {
  name: "",
  role: null,
  organization: null,
  level: null,
  email: null,
  phone: null,
  social: null,
  howMet: null,
  lastContact: null,
  nextStep: null,
  notes: null,
};

/** Suggestions for the Role box (anything can be typed). */
export const ROLE_SUGGESTIONS = ["Head coach", "Assistant coach", "Scout", "Recruiter", "Trainer", "Skills coach", "Agent", "Team manager", "Athletic director"];

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

const EMAIL_IN_TEXT = /[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+\.[a-z]{2,}/i;
const isEmail = (s: string) => z.email().safeParse(s).success;

/** A phone number as typed: digits with the usual spacing, brackets, dashes and "+", maybe an extension. */
export function looksLikePhone(value: string): boolean {
  const digits = value.replace(/\D/g, "").length;
  return /^\+?[\d\s().-]+((ext|x)\.?\s*\d+)?$/i.test(value.trim()) && digits >= 6 && digits <= 18;
}

/** A link that can be opened from the contact's social: a web link, or null for a plain handle. */
export function socialHref(value: string): string | null {
  const v = value.trim();
  if (/^https?:\/\/\S+$/i.test(v)) return v;
  if (/^(www\.)?(instagram\.com|x\.com|twitter\.com)\/\S+$/i.test(v)) return `https://${v}`;
  return null;
}

/** "tel:" link for a phone number as typed. */
export const telHref = (phone: string) => `tel:${phone.trim().startsWith("+") ? "+" : ""}${phone.replace(/\D/g, "")}`;

// ── Typing a contact in ─────────────────────────────────────────────────────

export type ContactFormResult = { ok: true; values: ContactValues } | { ok: false; fieldErrors: Record<string, string> };

/** Checks the add/edit form. `today` (YYYY-MM-DD) stops a last contact in the future. */
export function parseContactForm(formData: FormData, today: string): ContactFormResult {
  const errors: Record<string, string> = {};
  const values = { ...EMPTY_CONTACT };
  for (const { key, max } of CONTACT_FIELDS) {
    const raw = String(formData.get(key) ?? "");
    const value = key === "notes" ? raw.replace(/\r\n?/g, "\n").trim() : oneLine(raw);
    if (value.length > max) errors[key] = `Keep this under ${max} characters.`;
    if (key === "name") values.name = value;
    else values[key] = value || null;
  }
  if (!values.name) errors.name = "Add a name – a person, or an office like “Recruiting office”.";
  if (values.email && !errors.email && !isEmail(values.email)) errors.email = "Check the email address – it should look like name@example.com.";
  if (values.phone && !errors.phone && !looksLikePhone(values.phone)) errors.phone = "Check the phone number – digits, spaces and + only.";
  if (values.lastContact) {
    if (!isIsoDate(values.lastContact)) errors.lastContact = "Choose a valid date.";
    else if (values.lastContact > today) errors.lastContact = "That's in the future – leave it blank until you've been in touch.";
  }
  return Object.keys(errors).length ? { ok: false, fieldErrors: errors } : { ok: true, values };
}

/** Same person twice? The same email, or the same name at the same team. */
export function contactKeys(c: Pick<ContactValues, "name" | "email" | "organization">): string[] {
  const byName = `n:${oneLine(c.name).toLowerCase()}|${oneLine(c.organization ?? "").toLowerCase()}`;
  return c.email ? [`e:${c.email.trim().toLowerCase()}`, byName] : [byName];
}

// ── Bringing in a spreadsheet ───────────────────────────────────────────────

export const IMPORT_TARGETS = [
  "name",
  "firstName",
  "lastName",
  "role",
  "organization",
  "level",
  "email",
  "phone",
  "social",
  "howMet",
  "lastContact",
  "nextStep",
  "notes",
  "skip",
] as const;
export type ImportTarget = (typeof IMPORT_TARGETS)[number];

export const IMPORT_TARGET_LABEL: Record<ImportTarget, string> = {
  name: "Name",
  firstName: "First name",
  lastName: "Last name",
  role: FIELD_LABEL.role,
  organization: FIELD_LABEL.organization,
  level: FIELD_LABEL.level,
  email: FIELD_LABEL.email,
  phone: FIELD_LABEL.phone,
  social: FIELD_LABEL.social,
  howMet: FIELD_LABEL.howMet,
  lastContact: FIELD_LABEL.lastContact,
  nextStep: FIELD_LABEL.nextStep,
  notes: "Notes",
  skip: "Leave it out",
};

export const isImportTarget = (v: unknown): v is ImportTarget => typeof v === "string" && (IMPORT_TARGETS as readonly string[]).includes(v);

/**
 * The tables in a file that contacts can come from: each sheet of a spreadsheet
 * that has rows, or each table in a Word document. PDFs and photos have none.
 */
export function importableSheets(preview: FilePreview): PreviewSheet[] {
  if (preview.kind === "table") return preview.sheets.filter((s) => s.rows.length > 0);
  if (preview.kind !== "doc") return [];
  const sheets: PreviewSheet[] = [];
  for (const block of preview.blocks) {
    if (block.type !== "table" || block.rows.length < 2) continue;
    const width = Math.max(...block.rows.map((r) => r.length));
    const [head, ...body] = block.rows.map((r) => [...r, ...Array(width - r.length).fill("")]);
    sheets.push({ name: `Table ${sheets.length + 1}`, headers: head.map((h, i) => h.trim() || `Column ${i + 1}`), rows: body, totalRows: body.length });
  }
  return sheets;
}

/** Header words → where that column goes. Checked in order, so "Last contact" is a date before "contact" is a name. */
const HEADER_RULES: [ImportTarget, RegExp][] = [
  ["skip", /^(#|no|row|id|s no|ref)$/],
  ["email", /\be ?mail/],
  ["lastContact", /\blast (contact|contacted|spoke|spoken|touch)|\bdate contacted|\bcontacted (on|date)|\blast reached/],
  ["nextStep", /\bnext (step|steps|action|move)|\bfollow ?up|\bto ?do\b|\baction\b/],
  ["howMet", /\bhow (you |i |we |they )?(know|met)|\bwhere (you |i |we |they )?(met|from)|\bmet (at|through|via)|\bconnection|\brelationship|\bsource\b|\breferr/],
  ["phone", /\bphone|\bmobile|\bcell\b|\btel\b|\btelephone|^number$|\bcontact (no|number)|\bwhatsapp/],
  ["social", /\binstagram|\binsta\b|^ig$|\btwitter|^x$|\bx handle|\bsocials?\b|\bhandle/],
  ["firstName", /^(first|first name|firstname|given name|fname|forename)$/],
  ["lastName", /^(last|last name|lastname|surname|family name|lname)$/],
  ["level", /^(level|levels)$|\bdivision|^div$|\bleague|\bcompetition|\bconference|^tier$|\bgrade\b/],
  ["role", /\brole|\btitle\b|\bposition|\bjob\b|^type$|\bcoach type/],
  ["organization", /\bteam|\bschool|\bcollege|\buniversity|\buni\b|\bclub|\bprogram|\borgani[sz]ation|\borg\b|\bcompany|\bacademy|\binstitution|\bemployer|\bagency/],
  ["name", /\bname\b|^contact$|^coach$|^person$|^who$|^full name$|^contact name$/],
  ["notes", /\bnotes?\b|\bcomments?\b|\bremarks?\b|\bdetails?\b|\binfo\b/],
];

const normalHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9#]+/g, " ").trim();

/** Where a column most likely goes, from its header – or, when that says nothing, from what's in it. */
export function guessTarget(header: string, values: string[]): ImportTarget | null {
  const h = normalHeader(header);
  for (const [target, rule] of HEADER_RULES) if (rule.test(h)) return target;
  const sample = values.map((v) => v.trim()).filter(Boolean).slice(0, 20);
  if (sample.length) {
    if (sample.every((v) => EMAIL_IN_TEXT.test(v))) return "email";
    if (sample.every(looksLikePhone)) return "phone";
    if (sample.every((v) => /^@[\w.]{2,}$/.test(v) || socialHref(v))) return "social";
  }
  return null;
}

/**
 * A first guess at where every column goes. Columns we can't place go into notes
 * (with the column's name), so nothing is lost – and if no column looked like a
 * name, the first of those becomes the name.
 */
export function guessMapping(sheet: PreviewSheet): ImportTarget[] {
  const guesses = sheet.headers.map((h, i) => guessTarget(h, sheet.rows.map((r) => r[i] ?? "")));
  const hasName = guesses.some((g) => g === "name" || g === "firstName" || g === "lastName");
  let named = hasName;
  return guesses.map((g) => {
    if (g) return g;
    if (!named) {
      named = true;
      return "name";
    }
    return "notes";
  });
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");

function isoFrom(year: number, month: number, day: number): string | null {
  const y = year < 100 ? 2000 + year : year;
  const iso = `${y}-${pad(month)}-${pad(day)}`;
  return isIsoDate(iso) ? iso : null;
}

/**
 * A date as people type it in a spreadsheet: 2026-11-20, 20/11/2026 (day first,
 * unless that can't be right), 20 Nov 2026 or Nov 20, 2026. Null when it isn't one.
 */
export function parseLooseDate(value: string): string | null {
  const v = value.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1");
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[t\s].*)?$/.exec(v);
  if (m) return isoFrom(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(v);
  if (m) {
    const [a, b, y] = [+m[1], +m[2], +m[3]];
    return a <= 12 && b > 12 ? isoFrom(y, a, b) : isoFrom(y, b, a);
  }
  const month = (s: string) => MONTHS.indexOf(s.slice(0, 3)) + 1;
  m = /^(\d{1,2})[\s-]+([a-z]{3,9})\.?,?[\s-]+(\d{2}|\d{4})$/.exec(v);
  if (m && month(m[2])) return isoFrom(+m[3], month(m[2]), +m[1]);
  m = /^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(v);
  if (m && month(m[1])) return isoFrom(+m[3], month(m[1]), +m[2]);
  return null;
}

/**
 * One spreadsheet row as a contact, or null when there's nothing to go on (no
 * name, team, email, phone or handle). Anything that doesn't fit its box – an
 * email that isn't one, a date that isn't a date – is kept in the notes.
 */
export function rowToContact(headers: string[], row: string[], mapping: ImportTarget[]): ContactValues | null {
  const parts: Partial<Record<OptionalField | "name" | "firstName" | "lastName", string[]>> = {};
  const add = (key: keyof typeof parts, v: string) => (parts[key] ??= []).push(v);
  const notes: string[] = [];
  const toNotes = (i: number, v: string) => notes.push(/\b(notes?|comments?)\b/i.test(headers[i] ?? "") ? v : `${oneLine(headers[i] ?? `Column ${i + 1}`)}: ${v}`);

  mapping.forEach((target, i) => {
    const raw = (row[i] ?? "").replace(/\r\n?/g, "\n").trim();
    if (!raw || target === "skip") return;
    const v = target === "notes" ? raw : oneLine(raw);
    if (target === "notes") return toNotes(i, v);
    if (target === "email") {
      const email = EMAIL_IN_TEXT.exec(v)?.[0];
      return email && isEmail(email) && !parts.email ? add("email", email) : toNotes(i, v);
    }
    if (target === "lastContact") {
      const date = parseLooseDate(v);
      return date && !parts.lastContact ? add("lastContact", date) : toNotes(i, v);
    }
    add(target, v);
  });

  const join = (key: OptionalField, sep = ", ") => {
    const v = parts[key]?.join(sep);
    return v ? clip(v, MAX[key]) : null;
  };
  const name = parts.name?.join(" ") || [...(parts.firstName ?? []), ...(parts.lastName ?? [])].join(" ");
  const contact: ContactValues = {
    name: "",
    role: join("role"),
    organization: join("organization"),
    level: join("level"),
    email: parts.email?.[0] ? clip(parts.email[0], MAX.email) : null,
    phone: join("phone"),
    social: join("social"),
    howMet: join("howMet"),
    lastContact: parts.lastContact?.[0] ?? null,
    nextStep: join("nextStep"),
    notes: notes.length ? clip(notes.join("\n"), MAX.notes) : null,
  };
  const fallback = name || contact.organization || contact.email || contact.phone || contact.social;
  if (!fallback) return null;
  contact.name = clip(oneLine(fallback), MAX.name);
  return contact;
}

export interface ImportPlan {
  contacts: ContactValues[];
  /** Already in the list (or twice in the file). */
  duplicates: number;
  /** Rows with nothing to go on. */
  empty: number;
  /** Left out because the list is full. */
  overLimit: number;
}

/** Every row of a sheet as contacts, leaving out repeats of ones already in the list and anything past the limit. */
export function planImport(sheet: PreviewSheet, mapping: ImportTarget[], existingKeys: Iterable<string>, room: number): ImportPlan {
  const seen = new Set(existingKeys);
  const plan: ImportPlan = { contacts: [], duplicates: 0, empty: 0, overLimit: 0 };
  for (const row of sheet.rows) {
    const contact = rowToContact(sheet.headers, row, mapping);
    if (!contact) {
      plan.empty++;
      continue;
    }
    const keys = contactKeys(contact);
    if (keys.some((k) => seen.has(k))) {
      plan.duplicates++;
      continue;
    }
    if (plan.contacts.length >= room) {
      plan.overLimit++;
      continue;
    }
    keys.forEach((k) => seen.add(k));
    plan.contacts.push(contact);
  }
  return plan;
}

/** "1 contact", "40 contacts" */
export const contactCount = (n: number) => `${n} contact${n === 1 ? "" : "s"}`;
