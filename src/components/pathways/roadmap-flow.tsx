import { ArrowDown, ArrowRight, Check, Flag, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatDate, relativeDay } from "@/lib/dates";

/**
 * The roadmap as a flowchart: today, then each stage of the next 6–12 months
 * in date order (trials, tournaments, teams to try out for…), ending at where
 * the player is aiming to be in about three years. Top to bottom on phones,
 * left to right on wider screens. The consultant fills in every stage – nothing
 * here is fixed.
 */

export interface RoadmapStage {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  detail: string | null;
  /** The stage the most pressing goal is about. */
  pressing: boolean;
}

function Arrow() {
  return (
    <li aria-hidden className="flex shrink-0 items-center justify-center py-1 text-ink-3 sm:px-1 sm:py-0">
      <ArrowDown className="size-4 sm:hidden" />
      <ArrowRight className="hidden size-4 sm:block" />
    </li>
  );
}

const box = "flex w-full flex-col rounded-xl border p-3 sm:w-52 sm:shrink-0";

export function RoadmapFlow({
  stages,
  today,
  aim,
}: {
  stages: readonly RoadmapStage[];
  today: string;
  /** Where it ends: the 3-year goal, when there is one. */
  aim: { team: string | null; role: string | null; year: number | null } | null;
}) {
  const ordered = [...stages].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-2">
      <ol aria-label="Roadmap, in order" className="flex flex-col items-stretch sm:min-w-max sm:flex-row sm:items-stretch">
        <li className={cn(box, "justify-center border-dashed border-line-strong bg-surface-2/30 sm:w-28")}>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Now</p>
          <p className="text-sm text-ink-2">{formatDate(today, { day: "numeric", month: "short" })}</p>
        </li>
        {ordered.map((stage) => {
          const past = stage.date < today;
          return [
            <Arrow key={`${stage.id}-arrow`} />,
            <li
              key={stage.id}
              aria-current={stage.pressing ? "step" : undefined}
              className={cn(
                box,
                stage.pressing ? "border-accent bg-accent-soft ring-1 ring-accent/40" : "border-line bg-surface-2/50",
                past && !stage.pressing && "opacity-60",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn("flex size-6 items-center justify-center rounded-full", stage.pressing ? "bg-accent text-canvas" : "bg-surface-3 text-ink-2")} aria-hidden>
                  {past ? <Check className="size-3.5" /> : <Flag className="size-3.5" />}
                </span>
                {stage.pressing ? <Badge tone="accent">Most pressing</Badge> : past ? <span className="text-xs text-ink-3">Done</span> : null}
              </div>
              <p className="mt-2 text-sm font-semibold leading-snug text-ink">{stage.title}</p>
              <p className="mt-0.5 text-xs text-ink-3 tabular">
                {formatDate(stage.date, { day: "numeric", month: "short", year: "numeric" })}
                {past ? "" : ` · ${relativeDay(stage.date, today)}`}
              </p>
              {stage.detail ? <p className="mt-1.5 text-xs text-ink-2">{stage.detail}</p> : null}
            </li>,
          ];
        })}
        {aim && (aim.team || aim.role) ? (
          <>
            <Arrow />
            <li className={cn(box, "border-practice-line bg-practice-soft")}>
              <span className="flex size-6 items-center justify-center rounded-full bg-practice text-canvas" aria-hidden>
                <Target className="size-3.5" />
              </span>
              <p className="mt-2 text-xs font-medium uppercase tracking-wider text-practice">In about 3 years{aim.year ? ` · by ${aim.year}` : ""}</p>
              <p className="mt-0.5 text-sm font-semibold leading-snug text-ink">{aim.role || "Role not set"}</p>
              <p className="text-xs text-ink-2">{aim.team || "Team not set"}</p>
            </li>
          </>
        ) : null}
      </ol>
    </div>
  );
}
