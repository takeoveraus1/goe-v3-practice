import { Check, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TIER_META, formatPrice, type Tier } from "@/config/tiers";
import { cn } from "@/lib/cn";

const HEAD: Record<Tier, string> = {
  free: "bg-surface-3",
  self_directed: "bg-accent-soft",
  goe_directed: "bg-practice-soft",
};

/** One plan, as on the tiers sheet: who it's for, what's included, consultant time. */
export function TierCard({ tier, current = false, nextStep = false }: { tier: Tier; current?: boolean; nextStep?: boolean }) {
  const meta = TIER_META[tier];
  return (
    <section className={cn("flex flex-col overflow-hidden rounded-2xl border bg-surface", current ? "border-accent" : "border-line")} aria-label={meta.name}>
      <div className={cn("px-5 py-4", HEAD[tier])}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{meta.level}</p>
          {current ? <Badge tone="accent">Your plan</Badge> : nextStep ? <Badge>Next step up</Badge> : null}
        </div>
        <h3 className="mt-0.5 text-lg font-semibold">{meta.name}</h3>
      </div>
      <div className="flex flex-1 flex-col px-5 py-4">
        <p className="text-2xl font-semibold tabular">{formatPrice(tier)}</p>
        <p className="text-xs text-ink-3">{meta.priceNote}</p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-ink-3">Who it&apos;s for</p>
        <p className="mt-1 text-sm text-ink-2">{meta.who}</p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-ink-3">What&apos;s included</p>
        {meta.includesAbove ? <p className="mt-1 text-sm font-medium text-ink">{meta.includesAbove}</p> : null}
        <ul className="mt-1.5 flex-1 space-y-1">
          {meta.included.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm text-ink-2">
              <Check className={cn("mt-0.5 size-4 shrink-0", tier === "free" ? "text-ink-3" : "text-good")} aria-hidden />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-xs font-medium text-ink-2">
          <Clock className="size-3.5 text-ink-3" aria-hidden />
          {meta.consultantTime}
        </p>
      </div>
    </section>
  );
}
