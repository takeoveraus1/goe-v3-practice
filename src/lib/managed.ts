import type { Tier } from "@/config/tiers";

/**
 * Players a consultant adds and looks after themselves ("managed players").
 * They have no email of their own and can't log in. The account still needs a
 * unique email in the database, so it gets a made-up one on a domain that can
 * never receive mail (.invalid is reserved for exactly this). It's never shown.
 */
export const MANAGED_EMAIL_DOMAIN = "players.goe.invalid";

export function managedEmail(userId: string): string {
  return `managed-${userId}@${MANAGED_EMAIL_DOMAIN}`;
}

export function isManagedEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${MANAGED_EMAIL_DOMAIN}`);
}

/** The email to show for an account, or null for a managed player (theirs is made up). */
export function shownEmail(email: string): string | null {
  return isManagedEmail(email) ? null : email;
}

/**
 * Players a consultant manages get full access to everything on the platform –
 * there's no plan to pick. Stored as the top plan so every feature check passes.
 */
export const MANAGED_TIER = "goe_directed" satisfies Tier;
