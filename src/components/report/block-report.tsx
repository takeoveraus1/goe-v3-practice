import { CheckCircle2, ChevronLeft, Circle, Download, MessageSquareQuote } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TrendLegend, TrendMark, TrendWithLabel } from "@/components/v3/trend";
import { CONFIDENCE_LABELS, FEELING_LABELS, SESSION_TYPE_META } from "@/config/schedule";
import { V3_VERSION_LABEL, v3TrendName } from "@/config/v3";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import type { BlockReport } from "@/lib/report/data";
import { DIRECTION_TEXT, targetProgress, type Direction, type RatingSummary } from "@/lib/report/summary";
import { formatHours } from "@/lib/schedule/time";

const DIRECTION_TONE: Record<Direction, "good" | "neutral" | "bad"> = { up: "good", steady: "neutral", down: "bad" };

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "short", year: "numeric" });
const hours = (h: number) => (h > 0 ? formatHours(h) : "–");

function ReportSection({ number, title, description, children }: { number: number; title: string; description: string; children: ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Part {number}</p>
      <h2 className="mt-1 text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-ink-3">{description}</p>
      <div className="mt-5 space-y-5">{children}</div>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/50 px-3 py-2.5">
      <p className="text-lg font-semibold tabular">{value}</p>
      <p className="text-xs text-ink-3">{label}</p>
    </div>
  );
}

function statusLine(report: BlockReport): string {
  const { block } = report;
  if (block.phase === "past") return `Block finished ${longDate(block.endDate)}.`;
  if (block.phase === "current") return `In progress – week ${block.currentWeek} of ${block.totalWeeks}. This is the report so far.`;
  return `Starts ${longDate(block.startDate)}.`;
}

function ratingLine(summary: RatingSummary, labels: readonly string[]): ReactNode {
  if (summary.average === null) return <span className="text-ink-3">Not rated yet</span>;
  const word = labels[Math.min(Math.max(Math.round(summary.average), 1), 5) - 1];
  const trend = summary.direction === "up" ? ", lifting through the block" : summary.direction === "down" ? ", dipping through the block" : summary.direction === "steady" ? ", steady through the block" : "";
  return (
    <>
      <span className="font-medium text-ink">{word}</span> on average ({summary.average}/5 over {summary.count} session{summary.count === 1 ? "" : "s"}){trend}
    </>
  );
}

/** The end-of-block report: focus areas and hours, goals and progress, reflections and journal. */
export function BlockReportView({
  report,
  backHref,
  pdfHref,
  note,
  footer,
  viewer = "player",
}: {
  report: BlockReport;
  backHref: string;
  pdfHref: string;
  note?: ReactNode;
  footer?: ReactNode;
  /** The player reads "you"; the coach reads the player's name. */
  viewer?: "player" | "coach";
}) {
  const { block, sessions } = report;
  const first = report.athlete.name.split(" ")[0];
  const you = viewer === "player";
  const withTargets = report.focusAreas.filter((a) => a.targetHours);
  const weeks = Array.from({ length: block.totalWeeks }, (_, i) => i + 1);
  const typesDone = (Object.keys(sessions.doneByType) as Array<keyof typeof sessions.doneByType>)
    .filter((t) => sessions.doneByType[t] > 0)
    .map((t) => `${sessions.doneByType[t]} ${SESSION_TYPE_META[t].label.toLowerCase()}${sessions.doneByType[t] === 1 ? "" : t === "training" ? " sessions" : "s"}`);

  return (
    <div className="space-y-4">
      <div>
        <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden />
          Back to Player Development
        </Link>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-accent">{V3_VERSION_LABEL} · End-of-block report</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{block.name}</h1>
            <p className="mt-2 text-sm text-ink-2">
              {report.athlete.name} · {longDate(block.startDate)} – {longDate(block.endDate)} · {block.totalWeeks} week{block.totalWeeks === 1 ? "" : "s"}
              {report.coachName ? ` · Coach: ${report.coachName}` : ""}
            </p>
            <p className="mt-1 text-sm text-ink-3">{statusLine(report)}</p>
            {note ? <p className="mt-2 flex items-center gap-2 text-sm text-accent">{note}</p> : null}
          </div>
          {/* A plain link: the PDF comes from an API route, not a page. */}
          <a href={pdfHref} download className={buttonClasses("primary", "md", "shrink-0")}>
            <Download className="size-4" aria-hidden />
            Download PDF
          </a>
        </div>
      </div>

      <ReportSection
        number={1}
        title="Focus areas: trends and hours"
        description={
          you
            ? "How you rated each area week by week, which way it went over the block, and the hours you put in against your target."
            : `How ${first} rated each area week by week, which way it went over the block, and the hours put in against the target.`
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="hours logged" value={hours(sessions.totalHours)} />
          <Stat label={`sessions done (of ${sessions.planned})`} value={sessions.done} />
          <Stat label="didn't happen" value={sessions.skipped} />
          <Stat label="not logged" value={sessions.notLogged} />
        </div>
        {typesDone.length ? <p className="text-sm text-ink-2">Done: {typesDone.join(", ")}.</p> : null}

        {report.focusAreas.length ? (
          <>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <caption className="sr-only">Focus areas: weekly rating and hours</caption>
                <thead>
                  <tr className="border-b border-line bg-surface-2/50 text-left text-xs text-ink-3">
                    <th scope="col" className="px-3 py-2 font-medium">
                      Focus area
                    </th>
                    {weeks.map((w) => (
                      <th key={w} scope="col" className="px-1.5 py-2 text-center font-medium whitespace-nowrap">
                        Week {w}
                      </th>
                    ))}
                    <th scope="col" className="px-3 py-2 text-right font-medium whitespace-nowrap">
                      Hours
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                      Overall
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.focusAreas.map((area) => (
                    <tr key={area.id} className="border-b border-line last:border-0">
                      <th scope="row" className="min-w-36 px-3 py-2.5 text-left font-medium">
                        {area.name}
                      </th>
                      {area.weekly.map((w) => (
                        <td key={w.week} className="px-1.5 py-2 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <TrendMark
                              trend={w.trend}
                              size="sm"
                              missed={!w.trend && (block.phase === "past" || (block.currentWeek !== null && w.week < block.currentWeek))}
                              current={w.week === block.currentWeek}
                              label={`${area.name}, week ${w.week}: ${
                                w.trend ? v3TrendName(w.trend) : block.phase === "past" || (block.currentWeek !== null && w.week < block.currentWeek) ? "missed" : "not rated yet"
                              }`}
                            />
                            <span className="text-[11px] text-ink-3 tabular">{hours(w.hours)}</span>
                          </div>
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right tabular whitespace-nowrap">
                        <span className="font-semibold">{hours(area.totalHours)}</span>
                        {area.targetHours ? (
                          <>
                            <span className="text-ink-3"> of {formatHours(area.targetHours)}</span>
                            <span className="block text-[11px] text-ink-3">{targetProgress(area.totalHours, area.targetHours)!.percent}% of target</span>
                          </>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {area.trends.overall ? <Badge tone={DIRECTION_TONE[area.trends.overall]}>{DIRECTION_TEXT[area.trends.overall]}</Badge> : <span className="text-xs text-ink-3">Not rated yet</span>}
                        {area.trends.rated ? (
                          <p className="mt-1 text-[11px] text-ink-3">
                            {area.trends.up} up · {area.trends.same} same · {area.trends.down} down
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TrendLegend showGaps />
            {withTargets.length ? (
              <div>
                <h3 className="font-semibold">Time vs improvement</h3>
                <p className="mt-0.5 text-sm text-ink-3">Hours against the target, next to which way each area went.</p>
                <ul className="mt-3 space-y-3">
                  {withTargets.map((area) => {
                    const progress = targetProgress(area.totalHours, area.targetHours)!;
                    return (
                      <li key={area.id} className="grid gap-1.5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4">
                        <div>
                          <p className="flex flex-wrap justify-between gap-x-3 text-sm">
                            <span className="font-medium">{area.name}</span>
                            <span className="text-ink-2 tabular">
                              {hours(area.totalHours)} of {formatHours(area.targetHours!)} · {progress.percent}%
                            </span>
                          </p>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-accent-track" aria-hidden>
                            <div className={cn("h-full rounded-full", progress.percent >= 100 ? "bg-good" : "bg-accent")} style={{ width: `${progress.fraction * 100}%` }} />
                          </div>
                        </div>
                        {area.trends.overall ? (
                          <Badge tone={DIRECTION_TONE[area.trends.overall]} className="justify-self-start">
                            {DIRECTION_TEXT[area.trends.overall]}
                          </Badge>
                        ) : (
                          <span className="text-xs text-ink-3">Not rated yet</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-ink-3">This block has no focus areas.</p>
        )}
      </ReportSection>

      <ReportSection
        number={2}
        title="Pathways and progress"
        description={
          you
            ? "Where you're aiming to be, the road there, and how far through the action steps you are."
            : `Where ${first} is aiming to be, the road there, and how far through the action steps they are.`
        }
      >
        {report.aim ? (
          <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
            <span className="text-ink-3">Aiming for: </span>
            <span className="font-medium text-ink">{[report.aim.role, report.aim.team].filter(Boolean).join(", ")}</span>
            {report.aim.year ? ` by ${report.aim.year}` : ""}
          </p>
        ) : null}
        {report.roadmap.length ? (
          <div>
            <h3 className="font-semibold">The road there</h3>
            <ol className="mt-2 space-y-1.5" aria-label="Roadmap, in order">
              {report.roadmap.map((stage, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="w-28 shrink-0 text-ink-3 tabular">{longDate(stage.date)}</span>
                  <span className={stage.past ? "text-ink-3" : "text-ink"}>
                    <span className="font-medium">{stage.title}</span>
                    {stage.detail ? <span className="text-ink-3"> – {stage.detail}</span> : null}
                    {stage.pressing ? (
                      <Badge tone="accent" className="ml-2">
                        Most pressing
                      </Badge>
                    ) : null}
                    {stage.past ? <span className="ml-2 text-xs">Done</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        {report.goals.length ? (
          report.goals.map((goal) => (
            <div key={goal.horizonName} className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{goal.horizonName}</Badge>
                {goal.targetDate ? <span className="text-xs text-ink-3">Target: {longDate(goal.targetDate)}</span> : null}
              </div>
              <h3 className="mt-2 font-semibold">{goal.title}</h3>
              {goal.detail ? <p className="mt-1 text-sm text-ink-3">{goal.detail}</p> : null}
              {goal.progress.total ? (
                <>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-accent-track" aria-hidden>
                      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(goal.progress.fraction * 100)}%` }} />
                    </div>
                    <span className="text-sm font-medium tabular">
                      {goal.progress.done} of {goal.progress.total} steps done
                    </span>
                  </div>
                  {goal.doneInBlock ? <p className="mt-1 text-xs text-good">{goal.doneInBlock} ticked off during this block</p> : null}
                  <ul className="mt-3 space-y-1.5">
                    {goal.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        {step.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" aria-label="Done" /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-3" aria-label="To do" />}
                        <span className={step.done ? "text-ink-2" : "text-ink"}>
                          {step.text}
                          {step.dueDate ? (
                            <span className={cn("ml-2 text-xs", !step.done && step.dueDate < report.generatedOn ? "font-medium text-bad" : "text-ink-3")}>
                              {!step.done && step.dueDate < report.generatedOn ? "Overdue · was due" : "Due"} {formatDate(step.dueDate)}
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-2 text-sm text-ink-3">No action steps yet.</p>
              )}
            </div>
          ))
        ) : (
          <p className="text-sm text-ink-3">No goals set yet.</p>
        )}
      </ReportSection>

      <ReportSection
        number={3}
        title="Reflections and journal"
        description={
          you
            ? "What you wrote in your weekly check-ins and after each session, and how you felt."
            : `What ${first} wrote in the weekly check-ins and after each session, and how they felt.`
        }
      >
        <dl className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface-2/50 px-4 py-3">
            <dt className="text-xs font-medium text-ink-3">{you ? "How you felt after sessions" : `How ${first} felt after sessions`}</dt>
            <dd className="mt-1 text-sm text-ink-2">{ratingLine(report.feeling, FEELING_LABELS)}</dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-2/50 px-4 py-3">
            <dt className="text-xs font-medium text-ink-3">{you ? "Your confidence after sessions" : `${first}'s confidence after sessions`}</dt>
            <dd className="mt-1 text-sm text-ink-2">{ratingLine(report.confidence, CONFIDENCE_LABELS)}</dd>
          </div>
        </dl>

        <div>
          <h3 className="font-semibold">Weekly check-ins</h3>
          {report.checkIns.length ? (
            <ol className="mt-2 space-y-3">
              {report.checkIns.map((ci) => (
                <li key={ci.week} className="rounded-xl border border-line p-4">
                  <p className="text-xs font-medium text-ink-3">
                    Week {ci.week} · {longDate(ci.date)}
                  </p>
                  {ci.notes ? <p className="mt-1.5 whitespace-pre-line text-sm text-ink">{ci.notes}</p> : <p className="mt-1.5 text-sm text-ink-3">No journal entry.</p>}
                  {ci.areaNotes.length ? (
                    <ul className="mt-2 space-y-1">
                      {ci.areaNotes.map((n) => (
                        <li key={n.area} className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
                          <TrendWithLabel trend={n.trend} />
                          <span className="text-ink-3">{n.area}:</span> {n.note}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {ci.coachFeedback ? (
                    <p className="mt-3 flex gap-2 rounded-lg bg-practice-soft px-3 py-2 text-sm text-ink-2">
                      <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-practice" aria-hidden />
                      <span>
                        <span className="font-medium text-practice">{report.coachName ?? "Coach"}: </span>
                        {ci.coachFeedback}
                      </span>
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-ink-3">No check-ins yet.</p>
          )}
        </div>

        <div>
          <h3 className="font-semibold">Session notes</h3>
          {report.journal.length ? (
            <ol className="mt-2 space-y-3">
              {report.journal.map((e) => (
                <li key={e.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-medium text-ink-3">{formatDate(e.date, { weekday: "short", day: "numeric", month: "short" })}</p>
                    <span className="text-sm font-medium">{e.name}</span>
                    {e.completed ? (
                      e.hours > 0 ? (
                        <span className="text-xs text-ink-3">{formatHours(e.hours)}</span>
                      ) : null
                    ) : (
                      <Badge>Didn&apos;t happen</Badge>
                    )}
                  </div>
                  {e.howItWent ? <p className="mt-1.5 whitespace-pre-line text-sm text-ink">{e.howItWent}</p> : null}
                  {e.notes ? <p className={cn("whitespace-pre-line text-sm text-ink-2", e.howItWent ? "mt-1" : "mt-1.5")}>{e.notes}</p> : null}
                  {e.feeling || e.confidence ? (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {e.feeling ? <Badge>Felt: {FEELING_LABELS[e.feeling - 1]}</Badge> : null}
                      {e.confidence ? <Badge>Confidence: {CONFIDENCE_LABELS[e.confidence - 1]}</Badge> : null}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-ink-3">No session notes yet.</p>
          )}
        </div>
      </ReportSection>
      {footer}
    </div>
  );
}
