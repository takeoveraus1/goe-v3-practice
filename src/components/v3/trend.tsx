import { ArrowDownRight, ArrowRight, ArrowUpRight, X } from "lucide-react";
import { V3_TRENDS, v3TrendName, type V3Trend } from "@/config/v3";
import { cn } from "@/lib/cn";

/**
 * The one way a weekly rating is shown anywhere in the app: the same arrow,
 * colour and shape on the dashboard, in check-in history and on coach screens.
 */
export const TREND_ICON: Record<V3Trend, typeof ArrowUpRight> = { up: ArrowUpRight, same: ArrowRight, down: ArrowDownRight };

export const TREND_TONE: Record<V3Trend, string> = {
  up: "text-good bg-good-soft",
  same: "text-ink-2 bg-surface-3",
  down: "text-bad bg-bad-soft",
};

/**
 * A rating square. With no rating it shows why: `missed` (the week is over and
 * nobody checked in – an orange cross), `current` (this week – outlined), or a
 * faint dotted square for weeks still to come.
 */
export function TrendMark({
  trend,
  size = "md",
  label,
  current = false,
  missed = false,
}: {
  trend: V3Trend | null;
  size?: "sm" | "md";
  /** Accessible name; defaults to the rating's name. */
  label?: string;
  current?: boolean;
  missed?: boolean;
}) {
  const Icon = trend ? TREND_ICON[trend] : missed ? X : null;
  const name = label ?? (trend ? v3TrendName(trend) : missed ? "Missed" : current ? "Not rated yet" : "Still to come");
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md",
        size === "sm" ? "size-5" : "size-8",
        trend
          ? TREND_TONE[trend]
          : missed
            ? "border border-warn/50 bg-warn-soft text-warn"
            : current
              ? "border border-dashed border-practice-line"
              : "border border-dotted border-line-strong opacity-50",
      )}
    >
      {Icon ? <Icon className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden /> : null}
    </span>
  );
}

/** A rating with its name next to it, for lists. */
export function TrendWithLabel({ trend }: { trend: V3Trend | null }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <TrendMark trend={trend} size="sm" />
      <span className={trend ? "text-ink-2" : "text-ink-3"}>{trend ? v3TrendName(trend) : "Not rated"}</span>
    </span>
  );
}

export function TrendLegend({ showGaps = false }: { showGaps?: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3" aria-hidden>
      {V3_TRENDS.map((t) => (
        <span key={t.key} className="inline-flex items-center gap-1.5">
          <TrendMark trend={t.key} size="sm" />
          {t.name}
        </span>
      ))}
      {showGaps ? (
        <>
          <span className="inline-flex items-center gap-1.5">
            <TrendMark trend={null} size="sm" missed />
            Missed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <TrendMark trend={null} size="sm" />
            Still to come
          </span>
        </>
      ) : null}
    </p>
  );
}
