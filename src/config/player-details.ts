/** Options for the player's basic details ("About me"). */

export const PLAYER_POSITIONS = [
  { key: "pg", name: "Point guard", short: "PG" },
  { key: "sg", name: "Shooting guard", short: "SG" },
  { key: "sf", name: "Small forward", short: "SF" },
  { key: "pf", name: "Power forward", short: "PF" },
  { key: "c", name: "Centre", short: "C" },
] as const;
export type PlayerPosition = (typeof PLAYER_POSITIONS)[number]["key"];

export const HANDS = ["right", "left"] as const;
export type Hand = (typeof HANDS)[number];
export const HAND_NAME: Record<Hand, string> = { right: "Right", left: "Left" };

const POSITION_KEYS: ReadonlySet<string> = new Set(PLAYER_POSITIONS.map((p) => p.key));
export const isPlayerPosition = (value: string): value is PlayerPosition => POSITION_KEYS.has(value);
export const isHand = (value: string): value is Hand => (HANDS as readonly string[]).includes(value);

/** "PG / SG" for the positions picked, in the usual order. */
export function positionsLabel(keys: readonly string[]): string {
  return PLAYER_POSITIONS.filter((p) => keys.includes(p.key))
    .map((p) => p.short)
    .join(" / ");
}
