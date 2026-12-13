/**
 * A player's basic details ("About me"): reading and checking what was typed.
 * Players have to fill these in before they use the platform (see
 * missingDetails); a consultant filling them in for a player they manage can
 * leave any of them blank.
 */
import { z } from "zod";
import { HANDS, isPlayerPosition, type Hand } from "@/config/player-details";
import { isIsoDate } from "./dates";
import { normalizePhone } from "./phone";

export interface PlayerDetailsValues {
  dateOfBirth: string | null;
  basedIn: string | null;
  heightCm: number | null;
  /** Optional. */
  weightKg: number | null;
  hand: Hand | null;
  positions: string[];
  school: string | null;
  schoolFinishYear: number | null;
  team: string | null;
  instagram: string | null;
  xHandle: string | null;
  highlightsUrl: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  guardianEmail: string | null;
}

export const EMPTY_DETAILS: PlayerDetailsValues = {
  dateOfBirth: null,
  basedIn: null,
  heightCm: null,
  weightKg: null,
  hand: null,
  positions: [],
  school: null,
  schoolFinishYear: null,
  team: null,
  instagram: null,
  xHandle: null,
  highlightsUrl: null,
  guardianName: null,
  guardianPhone: null,
  guardianEmail: null,
};

/** True when nothing has been filled in yet. */
export function detailsAreEmpty(d: PlayerDetailsValues | null | undefined): boolean {
  if (!d) return true;
  return (Object.keys(EMPTY_DETAILS) as (keyof PlayerDetailsValues)[]).every((k) => {
    const v = d[k];
    return Array.isArray(v) ? v.length === 0 : v === null || v === "";
  });
}

/** Needed from every player. Socials and a highlights video are optional – not everyone has them. */
export const REQUIRED_DETAILS = ["dateOfBirth", "basedIn", "heightCm", "hand", "positions", "team"] as const;
/** Also needed from players under 18: their school, and a parent or guardian we can contact. */
export const REQUIRED_UNDER_18 = ["school", "schoolFinishYear", "guardianName", "guardianPhone", "guardianEmail"] as const;
export type RequiredDetail = (typeof REQUIRED_DETAILS)[number] | (typeof REQUIRED_UNDER_18)[number];

export const REQUIRED_MESSAGE: Record<RequiredDetail, string> = {
  dateOfBirth: "Enter your date of birth.",
  basedIn: "Say where you're based.",
  heightCm: "Enter your height in centimetres.",
  hand: "Choose your dominant hand.",
  positions: "Pick at least one position.",
  team: "Enter your current club or team.",
  school: "Enter your school – needed for players under 18.",
  schoolFinishYear: "Enter the year you finish school – needed for players under 18.",
  guardianName: "Needed for players under 18.",
  guardianPhone: "Needed for players under 18.",
  guardianEmail: "Needed for players under 18.",
};

/** The details a player still has to fill in (none once they're done). `today` is YYYY-MM-DD, for their age. */
export function missingDetails(d: PlayerDetailsValues | null | undefined, today: string): RequiredDetail[] {
  const v = d ?? EMPTY_DETAILS;
  const blank = (k: RequiredDetail) => {
    const value = v[k];
    return Array.isArray(value) ? value.length === 0 : value === null || value === "";
  };
  // No date of birth yet: ask for everything, so nobody under 18 slips through.
  const under18 = !v.dateOfBirth || ageOn(v.dateOfBirth, today) < 18;
  return [...REQUIRED_DETAILS, ...(under18 ? REQUIRED_UNDER_18 : [])].filter(blank);
}

const HANDLE_RULES = {
  // Instagram: letters, numbers, full stops and underscores, up to 30.
  instagram: { pattern: /^[a-z0-9._]{1,30}$/i, hosts: ["instagram.com", "instagr.am"] },
  // X: letters, numbers and underscores, up to 15.
  x: { pattern: /^[a-z0-9_]{1,15}$/i, hosts: ["x.com", "twitter.com"] },
} as const;

/**
 * A social handle from whatever was typed: "@mia.chen", "mia.chen" or a pasted
 * profile link all give "mia.chen". Blank gives null; something that can't be a
 * handle gives undefined.
 */
export function parseHandle(kind: keyof typeof HANDLE_RULES, input: string): string | null | undefined {
  let value = input.trim();
  if (!value) return null;
  const rule = HANDLE_RULES[kind];
  const link = /^(?:https?:\/\/)?(?:www\.|m\.|mobile\.)?([a-z.]+)\/(?:@)?([^/?#\s]+)/i.exec(value);
  if (link && (rule.hosts as readonly string[]).includes(link[1].toLowerCase())) value = link[2];
  value = value.replace(/^@/, "");
  return rule.pattern.test(value) ? value : undefined;
}

export const instagramUrl = (handle: string) => `https://www.instagram.com/${encodeURIComponent(handle)}/`;
export const xUrl = (handle: string) => `https://x.com/${encodeURIComponent(handle)}`;

/** Age in whole years on `today` (both YYYY-MM-DD). */
export function ageOn(dateOfBirth: string, today: string): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => v || null);

const wholeNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return n;
    });

const link = z
  .string()
  .trim()
  .max(500, "Keep the link under 500 characters.")
  .transform((v, ctx) => {
    if (!v) return null;
    const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    try {
      const url = new URL(withScheme);
      if ((url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".")) return url.toString();
    } catch {
      // falls through
    }
    ctx.addIssue({ code: "custom", message: "Paste the full link, e.g. https://youtu.be/…" });
    return z.NEVER;
  });

const FIELDS = [
  "dateOfBirth",
  "basedIn",
  "heightCm",
  "weightKg",
  "hand",
  "school",
  "schoolFinishYear",
  "team",
  "instagram",
  "xHandle",
  "highlightsUrl",
  "guardianName",
  "guardianPhone",
  "guardianEmail",
] as const;

export type DetailsResult = { ok: true; values: PlayerDetailsValues } | { ok: false; fieldErrors: Record<string, string> };

/**
 * Reads the About me form. `today` is YYYY-MM-DD, for checking the date of birth.
 * With `required`, the player's own details have to be complete (see missingDetails).
 */
export function parseDetailsForm(formData: FormData, today: string, { required = false }: { required?: boolean } = {}): DetailsResult {
  const raw: Record<string, string> = {};
  for (const field of FIELDS) {
    const v = formData.get(field);
    raw[field] = typeof v === "string" ? v : "";
  }
  const thisYear = Number(today.slice(0, 4));
  const schema = z.object({
    dateOfBirth: z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (!v) return null;
        if (!isIsoDate(v)) {
          ctx.addIssue({ code: "custom", message: "Choose a valid date." });
          return z.NEVER;
        }
        if (v >= today) {
          ctx.addIssue({ code: "custom", message: "The date of birth has to be in the past." });
          return z.NEVER;
        }
        const age = ageOn(v, today);
        if (age < 5 || age > 80) {
          ctx.addIssue({ code: "custom", message: "Check the year – that doesn't look right." });
          return z.NEVER;
        }
        return v;
      }),
    basedIn: text(80),
    heightCm: wholeNumber(100, 250, "Enter your height in centimetres, e.g. 185."),
    weightKg: wholeNumber(30, 200, "Enter your weight in kilograms, e.g. 80 – or leave it blank."),
    hand: z
      .string()
      .transform((v, ctx) => {
        if (!v) return null;
        if (!(HANDS as readonly string[]).includes(v)) {
          ctx.addIssue({ code: "custom", message: "Choose left or right." });
          return z.NEVER;
        }
        return v as Hand;
      }),
    school: text(100),
    schoolFinishYear: wholeNumber(thisYear - 40, thisYear + 15, `Enter a year, e.g. ${thisYear + 2}.`),
    team: text(120),
    instagram: z.string().transform((v, ctx) => {
      const handle = parseHandle("instagram", v);
      if (handle === undefined) {
        ctx.addIssue({ code: "custom", message: "That doesn't look like an Instagram handle. Try something like @mia.chen" });
        return z.NEVER;
      }
      return handle;
    }),
    xHandle: z.string().transform((v, ctx) => {
      const handle = parseHandle("x", v);
      if (handle === undefined) {
        ctx.addIssue({ code: "custom", message: "That doesn't look like an X handle. Try something like @miachen (letters, numbers and _ only)." });
        return z.NEVER;
      }
      return handle;
    }),
    highlightsUrl: link,
    guardianName: text(80),
    guardianPhone: z.string().transform((v, ctx) => {
      if (!v.trim()) return null;
      const phone = normalizePhone(v);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "That doesn't look like a phone number. Try something like 0412 345 678." });
        return z.NEVER;
      }
      return phone;
    }),
    guardianEmail: z
      .string()
      .trim()
      .toLowerCase()
      .transform((v, ctx) => {
        if (!v) return null;
        if (!z.email().safeParse(v).success) {
          ctx.addIssue({ code: "custom", message: "Enter a valid email address." });
          return z.NEVER;
        }
        return v;
      }),
  });

  const parsed = schema.safeParse(raw);
  const fieldErrors: Record<string, string> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
  }
  const picked = [...new Set(formData.getAll("positions").map(String))];
  if (picked.some((p) => !isPlayerPosition(p))) fieldErrors.positions = "Pick from the listed positions.";
  if (required) {
    // Check what's missing against what was typed, so a bad date of birth still asks for the under-18 details.
    const typed = parsed.success ? { ...parsed.data, positions: picked } : null;
    const dob = typed?.dateOfBirth ?? null;
    const asTyped: PlayerDetailsValues = typed ?? {
      ...EMPTY_DETAILS,
      ...Object.fromEntries(FIELDS.map((f) => [f, raw[f].trim() || null])),
      positions: picked,
    } as PlayerDetailsValues;
    for (const key of missingDetails({ ...asTyped, dateOfBirth: dob }, today)) {
      if (key === "dateOfBirth" && raw.dateOfBirth.trim()) continue; // already told what's wrong with it
      fieldErrors[key] ??= REQUIRED_MESSAGE[key];
    }
  }
  if (!parsed.success || Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  return { ok: true, values: { ...parsed.data, positions: picked } };
}
