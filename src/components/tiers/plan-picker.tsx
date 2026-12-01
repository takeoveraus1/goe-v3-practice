"use client";

import { Check } from "lucide-react";
import { FieldError } from "@/components/ui/field";
import { TIERS, TIER_META, formatPrice, type Tier } from "@/config/tiers";
import { cn } from "@/lib/cn";

/** The three plans as big radio cards: level, name, price and the key things included. */
export function PlanPicker({
  name = "tier",
  value,
  onChange,
  error,
  legend = "Choose your plan",
}: {
  name?: string;
  value: Tier | null;
  onChange: (tier: Tier) => void;
  error?: string;
  legend?: string;
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="text-sm font-medium text-ink-2">{legend}</legend>
      <div className="mt-2 space-y-2">
        {TIERS.map((tier) => {
          const meta = TIER_META[tier];
          const checked = value === tier;
          return (
            <label
              key={tier}
              className={cn(
                "block cursor-pointer rounded-xl border p-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent",
                checked ? "border-accent bg-accent-soft" : "border-line-strong bg-surface-2 hover:border-ink-3",
              )}
            >
              <input type="radio" name={name} value={tier} checked={checked} onChange={() => onChange(tier)} className="sr-only" />
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-3">{meta.level}</span>
                  <span className="block font-semibold text-ink">{meta.name}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold text-ink tabular">{formatPrice(tier)}</span>
                  <span className="block text-[11px] text-ink-3">{tier === "free" ? meta.priceNote : meta.priceNote.split(" · ")[0]}</span>
                </span>
              </span>
              <span className="mt-2 block text-xs text-ink-3">{meta.who}</span>
              <span className="mt-2 block space-y-0.5">
                {(meta.includesAbove ? [meta.includesAbove, ...meta.included] : meta.included).slice(0, 4).map((item) => (
                  <span key={item} className="flex items-start gap-1.5 text-xs text-ink-2">
                    <Check className={cn("mt-0.5 size-3 shrink-0", tier === "free" ? "text-ink-3" : "text-good")} aria-hidden />
                    {item}
                  </span>
                ))}
              </span>
            </label>
          );
        })}
      </div>
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </fieldset>
  );
}
