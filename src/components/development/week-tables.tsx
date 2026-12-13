import { CalendarPlus, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { SESSION_TYPE_META } from "@/config/schedule";
import type { SessionType } from "@/db/schema";
import { cn } from "@/lib/cn";
import { formatDate, formatTimeRange } from "@/lib/dates";
import { openWeekNumber, weekHeading, type BlockWeek } from "@/lib/development/weeks";
import { formatHours } from "@/lib/schedule/time";
import type { SessionStatus } from "@/lib/schedule/week";

/**
 * Player Development, week by week: one table per week of the training block,
 * headed "Week beginning … – Week ending …", listing everything planned that
 * week. Clicking a session opens it, where the player leaves their feedback
 * (how it went, hours, notes).
 *
 * This is a trial layout. To change what the tables show, edit COLUMNS below:
 * add, remove or reorder columns, or change what a cell shows.
 */

export interface WeekRow {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  type: SessionType;
  name: string;
  /** Focus areas planned for this session. */
  focus: string[];
  status: SessionStatus;
  hours: number;
  /** The session's own page, where feedback is left. */
  href: string;
}

interface CellContext {
  /** The player (or the consultant for a player they manage) can leave feedback. */
  canLog: boolean;
}

interface Column {
  key: string;
  label: string;
  /** False to leave it out on phones, where there's less room. */
  onPhone: boolean;
  cell: (row: WeekRow, ctx: CellContext) => ReactNode;
}

const TYPE_BAR: Record<SessionType, string> = { workout: "bg-accent", training: "bg-good", game: "bg-warn" };

const COLUMNS: Column[] = [
  {
    key: "day",
    label: "Day",
    onPhone: true,
    cell: (r) => (
      <>
        <span className="block font-medium text-ink">{formatDate(r.date, { weekday: "short", day: "numeric" })}</span>
        <span className="block text-xs text-ink-3 tabular">{formatTimeRange(r.startTime, r.endTime)}</span>
      </>
    ),
  },
  {
    key: "session",
    label: "Session",
    onPhone: true,
    cell: (r) => (
      <span className="flex items-start gap-2">
        <span aria-hidden className={cn("mt-1 h-3.5 w-1 shrink-0 rounded-full", TYPE_BAR[r.type])} />
        <span className="min-w-0">
          <Link href={r.href} className="font-medium text-ink hover:text-practice hover:underline">
            {r.name}
          </Link>
          <span className="block text-xs text-ink-3">
            {SESSION_TYPE_META[r.type].label}
            {/* On phones the focus areas go here, as their column is left out. */}
            {r.focus.length ? <span className="sm:hidden"> · {r.focus.join(", ")}</span> : null}
          </span>
        </span>
      </span>
    ),
  },
  {
    key: "focus",
    label: "Working on",
    onPhone: false,
    cell: (r) => (r.focus.length ? r.focus.join(", ") : <span className="text-ink-3">–</span>),
  },
  {
    key: "feedback",
    label: "Feedback",
    onPhone: true,
    cell: (r, { canLog }) => {
      switch (r.status) {
        case "logged":
          return <Badge tone="good">Done{r.hours > 0 ? ` · ${formatHours(r.hours)}` : ""}</Badge>;
        case "skipped":
          return <Badge>Didn&apos;t happen</Badge>;
        case "to_log":
          return canLog ? (
            <Link href={r.href} className="inline-flex rounded-full bg-accent-fill px-3 py-1 text-xs font-semibold whitespace-nowrap text-on-accent" aria-label={`Add feedback: ${r.name}`}>
              Add feedback
            </Link>
          ) : (
            <Badge tone="warn">No feedback yet</Badge>
          );
        default:
          return <span className="text-xs text-ink-3">Planned</span>;
      }
    },
  },
];

function WeekSummary({ week, rows }: { week: BlockWeek<WeekRow>; rows: WeekRow[] }) {
  if (!rows.length) return <span className="text-xs text-ink-3">{week.phase === "upcoming" ? "Nothing planned yet" : "No sessions"}</span>;
  const done = rows.filter((r) => r.status === "logged").length;
  const waiting = rows.filter((r) => r.status === "to_log").length;
  return (
    <span className="text-xs text-ink-3">
      {rows.length} {rows.length === 1 ? "session" : "sessions"} · {done} done
      {waiting ? <span className="text-warn"> · {waiting} to give feedback on</span> : null}
    </span>
  );
}

export function WeekTables({
  weeks,
  today,
  focusAreas,
  showSessions,
  canLog,
  weekHref,
  newSessionHref,
}: {
  weeks: BlockWeek<WeekRow>[];
  today: string;
  /** The block's focus areas: what the player works on every week. */
  focusAreas: string[];
  /** False on a plan without the weekly schedule: each week then lists the focus areas only. */
  showSessions: boolean;
  canLog: boolean;
  /** The week planner for a given Monday. */
  weekHref: (monday: string) => string;
  /** Adding a session on a given day, or null when the viewer can't. */
  newSessionHref: ((date: string) => string) | null;
}) {
  const open = openWeekNumber(weeks);
  return (
    <div className="space-y-2">
      {weeks.map((week) => {
        const rows = week.sessions;
        const heading = weekHeading(week);
        return (
          <details key={week.number} open={week.number === open} className="group rounded-xl border border-line">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-surface-2/40 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-3">
                  Week {week.number}
                  {week.phase === "current" ? <Badge tone="accent">This week</Badge> : null}
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-ink">{heading}</span>
                {showSessions ? <WeekSummary week={week} rows={rows} /> : null}
              </span>
              <ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="space-y-3 border-t border-line px-4 py-3">
              {focusAreas.length ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-ink-3">Focus areas:</span>
                  {focusAreas.map((name) => (
                    <Badge key={name}>{name}</Badge>
                  ))}
                </div>
              ) : null}

              {showSessions ? (
                rows.length ? (
                  <div className="-mx-4 overflow-x-auto sm:mx-0">
                    <table className="w-full text-sm">
                      <caption className="sr-only">{heading}</caption>
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-ink-3">
                          {COLUMNS.map((c) => (
                            <th key={c.key} scope="col" className={cn("px-4 py-2 font-medium sm:px-2 sm:first:pl-0", !c.onPhone && "hidden sm:table-cell")}>
                              {c.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.id} className="border-b border-line align-top last:border-0">
                            {COLUMNS.map((c) => (
                              <td key={c.key} className={cn("px-4 py-2.5 sm:px-2 sm:first:pl-0", !c.onPhone && "hidden text-ink-2 sm:table-cell")}>
                                {c.cell(row, { canLog })}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-ink-3">{week.phase === "past" ? "Nothing was planned this week." : "Nothing planned for this week yet."}</p>
                )
              ) : null}

              {showSessions ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                  {newSessionHref && week.phase !== "past" ? (
                    <Link href={newSessionHref(week.phase === "current" ? today : week.start)} className="inline-flex items-center gap-1.5 text-sm font-medium text-practice hover:underline">
                      <CalendarPlus className="size-4" aria-hidden />
                      Add a session
                    </Link>
                  ) : null}
                  <Link href={weekHref(week.start)} className="inline-flex items-center gap-1 text-sm font-medium text-practice hover:underline">
                    Open the week planner
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </div>
              ) : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}
