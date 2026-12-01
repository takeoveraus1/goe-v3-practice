import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FEATURE_NAME, TIER_META, formatPrice, tierLabel, tiersWith, type Feature, type Tier } from "@/config/tiers";
import { getAthleteTier } from "@/lib/tiers";

/** Shown instead of a page whose feature isn't in the player's plan. */
export function NotInPlan({ feature, tier }: { feature: Feature; tier: Tier }) {
  const options = tiersWith(feature);
  return (
    <Card className="mx-auto mt-6 max-w-lg p-6 text-center sm:p-8">
      <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-surface-2 text-ink-3">
        <Lock className="size-5" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold">{FEATURE_NAME[feature]} isn&apos;t part of your plan</h1>
      <p className="mt-2 text-sm text-ink-3">
        You&apos;re on <span className="font-medium text-ink-2">{tierLabel(tier)}</span>. It&apos;s included in{" "}
        {options.map((t, i) => (
          <span key={t}>
            {i > 0 ? (i === options.length - 1 ? " and " : ", ") : ""}
            <span className="font-medium text-ink-2">{TIER_META[t].name}</span> ({formatPrice(t)})
          </span>
        ))}
        .
      </p>
      <ButtonLink href="/athlete/plan" className="mt-5">
        See plans
      </ButtonLink>
    </Card>
  );
}

/** For a player's page: the "not in your plan" screen if their tier doesn't include `feature`, otherwise null. */
export async function planGate(athleteId: string, feature: Feature): Promise<ReactNode | null> {
  const tier = await getAthleteTier(athleteId);
  return TIER_META[tier].features.includes(feature) ? null : <NotInPlan feature={feature} tier={tier} />;
}
