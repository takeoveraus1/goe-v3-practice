/**
 * Service tiers (GOE Next Level draft, updated after the 26 Nov meeting).
 * Prices are AUD incl. GST, per week; every tier runs in 4-week blocks.
 * Names and prices are still to be confirmed – change them here.
 *
 * What a player can open in the app depends only on FEATURES below. Coaches
 * always see everything for players on their roster ("your consultant can still see and
 * direct their work").
 */

export const TIERS = ["free", "self_directed", "goe_directed"] as const;
export type Tier = (typeof TIERS)[number];

/** App features that depend on the tier. Profile, archetype, roadmap and training blocks are for everyone. */
export const FEATURES = ["action_steps", "schedule", "reminders", "check_ins", "reports", "contacts"] as const;
export type Feature = (typeof FEATURES)[number];

export const FEATURE_NAME: Record<Feature, string> = {
  action_steps: "Action Steps",
  schedule: "The weekly schedule",
  reminders: "Session reminders",
  check_ins: "Weekly check-ins and journal",
  reports: "The end-of-block report",
  contacts: "Your contacts list",
};

export interface TierMeta {
  /** "No subscription", "Tier 1", "Tier 2" */
  level: string;
  name: string;
  /** AUD per week, incl. GST. */
  weeklyPrice: number;
  priceNote: string;
  who: string;
  /** What's included, as shown to players. */
  included: string[];
  /** Shown above the list, e.g. "Everything in Self-directed, plus". */
  includesAbove?: string;
  consultantTime: string;
  features: readonly Feature[];
}

const SELF_DIRECTED_FEATURES: readonly Feature[] = ["action_steps", "schedule", "reminders", "check_ins", "reports", "contacts"];

export const TIER_META: Record<Tier, TierMeta> = {
  free: {
    level: "No subscription",
    name: "Free profile",
    weeklyPrice: 0,
    priceNote: "Stays in the system",
    who: "Players who'd rather not pay for now – their profile stays on the platform",
    included: ["Profile, archetype and history kept", "Your consultant can still see and direct your work", "No action steps, schedule, reminders, check-ins, reports or contacts list"],
    consultantTime: "No ongoing consultant time",
    features: [],
  },
  self_directed: {
    level: "Tier 1",
    name: "Self-directed",
    weeklyPrice: 9.99,
    priceNote: "About $40 per 4-week block",
    who: "Players who want structure and run their own training",
    included: [
      "Goals with action steps you tick off as you go",
      "Scheduling tool for workouts, training and games",
      "Reminders after every session to log hours per focus area",
      "Weekly check-ins and journal",
      "Automated end-of-block report (PDF)",
      "Your contacts list of coaches, scouts and recruiters – bring it in from a spreadsheet, then add to it and keep it up to date here",
      "Technical support",
      "20-minute call with your consultant after each block to set up the next one",
    ],
    consultantTime: "About 20 minutes per block",
    features: SELF_DIRECTED_FEATURES,
  },
  goe_directed: {
    level: "Tier 2",
    name: "GOE Directed",
    weeklyPrice: 79.99,
    priceNote: "About $320 per 4-week block · scholarships available at our discretion",
    who: "Players and parents navigating the rep, state, high school, college or pro pathway",
    includesAbove: "Everything in Self-directed, plus",
    included: ["30-minute call with your consultant every fortnight", "Pathway guidance: trials, recruitment, game tape, relationships with coaches", "Block review and set-up done in the calls"],
    consultantTime: "About 60 minutes per block",
    features: SELF_DIRECTED_FEATURES,
  },
};

/**
 * Gentle nudges to the next plan up – one line, easy to hide, never in the way.
 * Shown to players only (never to coaches, and never on GOE Directed).
 */
export const UPGRADE_NUDGES: Partial<Record<Tier, { to: Tier; dashboard: string; report?: string }>> = {
  free: {
    to: "self_directed",
    dashboard:
      "Get more out of every session. Self-directed adds action steps, a weekly schedule, a reminder after each session, weekly check-ins and an end-of-block report, for $9.99 a week.",
  },
  self_directed: {
    to: "goe_directed",
    dashboard:
      "Working towards trials, a rep side or college? GOE Directed adds a 30-minute call with your consultant every fortnight, plus guidance on trials, recruitment and game tape.",
    report: "Want your consultant to go through a block like this with you every fortnight? That's part of GOE Directed.",
  },
};

/** What every GOE client gets, whatever they pay. */
export const EVERY_CLIENT = {
  title: "Every GOE client · profile and 20-minute intro call with a GOE consultant",
  detail: "Archetype question list and 3-year road map. Required for everyone working with GOE.",
  rollOut: "First month free for existing clients during roll-out",
};

/** Where it can lead: GOE pathways. */
export const PATHWAYS = [
  { name: "GOE Directed", detail: "Weekly subscription, on the platform" },
  { name: "NIL representation", detail: "Grind Over Everything represents the player; commission-based" },
  { name: "Pro representation", detail: "Commission on contracts; the platform is already in place" },
] as const;

export function isTier(value: unknown): value is Tier {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export function hasFeature(tier: Tier, feature: Feature): boolean {
  return TIER_META[tier].features.includes(feature);
}

/** "$9.99 / week", or "Free". */
export function formatPrice(tier: Tier): string {
  const price = TIER_META[tier].weeklyPrice;
  return price === 0 ? "Free" : `$${price.toFixed(2)} / week`;
}

/** "Tier 1 · Self-directed" */
export function tierLabel(tier: Tier): string {
  return `${TIER_META[tier].level} · ${TIER_META[tier].name}`;
}

/** The tiers that include a feature, for "this is part of …" messages. */
export function tiersWith(feature: Feature): Tier[] {
  return TIERS.filter((t) => hasFeature(t, feature));
}
