import { CalendarDays, Check, CircleDashed, FileText, Lock, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { V3_GOAL_HORIZONS, V3_MAX_CATEGORIES, V3_VERSION_LABEL, v3ArchetypeName, v3ContextName, v3TrendName } from "@/config/v3";
import type { Role } from "@/db/schema";
import { cn } from "@/lib/cn";
import { formatDate, relativeDay, startOfWeek } from "@/lib/dates";
import type { V3BlockView, V3GoalView, V3Plan } from "@/lib/v3/data";
import { V3_CONSULTANT_STEPS, V3_SETUP_HREF, v3NextSetupStep, v3PlanSetupSteps, v3SetupLock, type V3SetupStep } from "@/lib/v3/setup";
import { StepToggle } from "./step-toggle";
import { TrendLegend, TrendMark } from "./trend";
import type { Feature } from "@/config/tiers";
import { SECTION_TITLE } from "@/config/dashboard";
import { PlayerProfileCard, type PlayerProfileData } from "./player-profile";
import { RoadmapFlow } from "@/components/pathways/roadmap-flow";
import { WeekTables, type WeekRow } from "@/components/development/week-tables";
import { SESSION_TYPE_META } from "@/config/schedule";
import { blockWeeks } from "@/lib/development/weeks";
import type { WeekSession } from "@/lib/schedule/data";
import type { LocalNow } from "@/lib/schedule/time";
import { sessionStatus } from "@/lib/schedule/week";

/** What the weekly tables need: the block's sessions, and who can leave feedback on them. */
export interface WeekData {
  sessions: WeekSession[];
  now: LocalNow;
  /** The player, or the consultant for a player they manage. */
  canLog: boolean;
}

function weekRows(sessions: readonly WeekSession[], block: { categories: ReadonlyArray<{ id: string; name: string }> }, now: LocalNow, base: string): WeekRow[] {
  const names = new Map(block.categories.map((c) => [c.id, c.name]));
  return sessions.map((s) => ({
    id: s.id,
    date: s.date,
    startTime: s.startTime,
    endTime: s.endTime,
    type: s.type,
    name: s.title || SESSION_TYPE_META[s.type].label,
    focus: s.plannedCategoryIds.map((id) => names.get(id)).filter((n): n is string => Boolean(n)),
    status: sessionStatus(s, now),
    hours: s.totalHours,
    href: `${base}/week/${s.id}`,
  }));
}

/**
 * The player's pages: the dashboard (Identity), Player Development and
 * Pathways – the same for the athlete and their coach. The page list lives in
 * src/config/dashboard.ts, which the menu is built from too.
 */

const day = (iso: string) => formatDate(iso, { weekday: "short", day: "numeric", month: "short" });
const dayWithYear = (iso: string) => formatDate(iso, { day: "numeric", month: "short", year: "numeric" });

function EditLink({ href, label = "Edit" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-practice hover:underline">
      <Pencil className="size-3.5" aria-hidden />
      {label}
    </Link>
  );
}

/**
 * One part of the plan. On the dashboard it's a card with its own heading; on
 * a page of its own (`page`), its heading is the page's title – h1 for the
 * player, h2 for a consultant (whose page title is the player's name).
 */
export function Section({
  id,
  title,
  description,
  action,
  page,
  children,
}: {
  id: string;
  title: string;
  description: string;
  action?: ReactNode;
  page?: "h1" | "h2";
  children: ReactNode;
}) {
  if (page) {
    const Heading = page;
    return (
      <section id={id} aria-labelledby={`${id}-title`}>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {page === "h1" ? <p className="text-xs font-medium uppercase tracking-wider text-accent">{V3_VERSION_LABEL}</p> : null}
            <Heading id={`${id}-title`} className={page === "h1" ? "mt-1 text-2xl font-semibold tracking-tight sm:text-3xl" : "text-xl font-semibold tracking-tight"}>
              {title}
            </Heading>
            <p className="mt-2 max-w-2xl text-sm text-ink-3">{description}</p>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
        <Card className="p-5">{children}</Card>
      </section>
    );
  }
  return (
    <Card id={id} aria-labelledby={`${id}-title`}>
      <div className="flex items-start justify-between gap-4 px-5 pt-5">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-3">{description}</p>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </Card>
  );
}

function Empty({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-3">{children}</p>
      {action}
    </div>
  );
}

/** "Week 3 check-in is due today", "Week 2 checked in ✓", … */
export function CheckInStatusLine({ block, today }: { block: V3BlockView; today: string }) {
  const s = block.checkInStatus;
  let text: ReactNode;
  let tone = "text-ink-2";
  switch (s.kind) {
    case "not_started":
      text = `Weekly check-ins start when the block does (${day(s.startsOn)}).`;
      break;
    case "open":
      tone = s.dueToday ? "text-warn" : "text-ink";
      text = s.dueToday ? `Week ${s.week} check-in is due today.` : `Week ${s.week} check-in is open · due ${day(s.dueDate)} (${relativeDay(s.dueDate, today)}).`;
      break;
    case "done":
      tone = "text-good";
      text = s.nextDueDate ? `Week ${s.week} checked in ✓ · next one due ${day(s.nextDueDate)}.` : `Week ${s.week} checked in ✓ · that's the last week of the block.`;
      break;
    case "finished":
      text = "Block finished.";
      break;
  }
  return (
    <div className="text-sm">
      <p className={tone}>{text}</p>
      {block.missedWeeks.length > 0 ? (
        <p className="mt-1 text-xs text-warn">Missed: week {block.missedWeeks.join(", ")} – you can still catch up.</p>
      ) : null}
    </div>
  );
}

/** "Do Player Development first", in place of a button for a part that isn't open yet. */
function LockedNote({ lock, base }: { lock: V3SetupStep; base: string }) {
  return (
    <Link href={`${base}${V3_SETUP_HREF[lock.key]}`} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <Lock className="size-3.5" aria-hidden />
      Do {lock.label} first
    </Link>
  );
}

/** Shown until every part is set up, in the same order as the menu. Each part opens once the one before it is done. */
function GettingStarted({ steps, base, you }: { steps: V3SetupStep[]; base: string; you: boolean }) {
  const next = v3NextSetupStep(steps);
  if (!next) return null;
  return (
    <Card className="border-practice-line p-5">
      <h2 className="font-semibold">{steps[0]?.anyOrder ? "Set up the plan" : "Set up the plan in this order"}</h2>
      <p className="mt-1 text-sm text-ink-3">
        {steps[0]?.anyOrder
          ? "They match the pages in the menu. Fill them in, in any order you like."
          : "Each part opens once the one before it is done. They match the pages in the menu, in order."}
        {you ? " Your consultant fills in Pathways with you." : ""}
      </p>
      <ol className={cn("mt-4 grid gap-2 sm:grid-cols-2", steps.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        {steps.map((step, i) => {
          const locked = v3SetupLock(steps, step.key) !== null;
          // Pathways is the consultant's to fill in, so it's not a link for the player.
          const theirs = you && V3_CONSULTANT_STEPS.has(step.key) && !step.done;
          const isNext = step.key === next.key && !theirs;
          const inner = (
            <>
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  step.done ? "bg-good text-canvas" : "bg-surface-3 text-ink-2",
                )}
                aria-hidden
              >
                {step.done ? <Check className="size-3.5" strokeWidth={3} /> : locked ? <Lock className="size-3" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-medium text-ink">{step.label}</span>
                <span className={cn("block text-xs", step.done ? "text-good" : isNext ? "text-accent" : "text-ink-3")}>
                  {step.done ? "Done" : theirs ? "Your consultant does this" : isNext ? "Do this next" : locked ? "Locked" : "To do"}
                </span>
              </span>
            </>
          );
          const box = "flex h-full items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors";
          return (
            <li key={step.key}>
              {theirs ? (
                <div className={cn(box, "border-line bg-surface-2/30")}>{inner}</div>
              ) : locked ? (
                <div className={cn(box, "border-line bg-surface-2/30 opacity-60")} aria-label={`${step.label} – locked until the step before it is done`}>
                  {inner}
                </div>
              ) : (
                <Link
                  href={`${base}${V3_SETUP_HREF[step.key]}`}
                  className={cn(box, isNext ? "border-accent bg-accent-soft hover:bg-accent-soft/70" : "border-line bg-surface-2/50 hover:border-line-strong")}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function IdentitySection({ plan, base, you, today, profile }: { plan: V3Plan; base: string; you: boolean; today: string; profile: PlayerProfileData }) {
  const p = plan.profile;
  const primary = v3ArchetypeName(p?.primaryArchetype);
  const secondary = v3ArchetypeName(p?.secondaryArchetype);
  return (
    <Section
      id="identity"
      title={SECTION_TITLE.identity}
      description={you ? "Who you are as a player, and where you're at right now." : "Who the player is, and where they're at right now."}
      action={profile.editHref ? <EditLink href={profile.editHref} label="Edit details" /> : null}
    >
      <PlayerProfileCard profile={profile} today={today} you={you} />
      <div className="mt-5 border-t border-line pt-5">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h3 className="font-semibold">Archetype and where things are at</h3>
          <EditLink href={`${base}/profile`} />
        </div>
        {primary || (p && p.contexts.length) ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Archetype</p>
              {primary ? (
                <p className="mt-1 text-lg font-semibold leading-snug">
                  {primary}
                  {secondary ? <span className="font-normal text-ink-2"> with {secondary}</span> : null}
                </p>
              ) : (
                <p className="mt-1 text-sm text-ink-3">Not set yet.</p>
              )}
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-ink-3">Current context</p>
              {p && p.contexts.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {p.contexts.map((c) => (
                    <li key={c}>
                      <Badge tone="accent">{v3ContextName(c)}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-ink-3">Not set yet.</p>
              )}
              {p?.contextNote ? <p className="mt-2 whitespace-pre-line text-sm text-ink-2">{p.contextNote}</p> : null}
            </div>
          </div>
        ) : (
          <Empty action={<ButtonLink href={`${base}/profile`} size="sm">Set the archetype</ButtonLink>}>
            Pick an archetype (just a label – no scores) and say where things are at: off-season, lead-up to trials, coming back from injury…
          </Empty>
        )}
      </div>
    </Section>
  );
}

const PHASE_BADGE = {
  current: { tone: "accent", label: "Current" },
  upcoming: { tone: "neutral", label: "Upcoming" },
  past: { tone: "neutral", label: "Finished" },
} as const;

/** A block week that has finished (so a missing rating means it was missed). */
function weekIsOver(progress: V3BlockView["progress"], week: number): boolean {
  if (progress.phase === "past") return true;
  if (progress.phase === "upcoming") return false;
  return progress.currentWeek !== null && week < progress.currentWeek;
}

function TrainingBlockSection({
  plan,
  today,
  base,
  features,
  lock,
  week,
  page,
}: {
  plan: V3Plan;
  today: string;
  base: string;
  features: ReadonlySet<Feature>;
  /** The earlier part to do first, while a first block can't be added yet. */
  lock: V3SetupStep | null;
  week: WeekData;
  page: "h1" | "h2";
}) {
  const showReports = features.has("reports");
  const block = plan.currentBlock ?? plan.nextBlock;
  const others = [...plan.blocks].reverse().filter((b) => b.id !== block?.id);
  const newBlock = (
    <ButtonLink href={`${base}/blocks/new`} size="sm" variant={block ? "secondary" : "primary"}>
      <Plus className="size-4" aria-hidden />
      New block
    </ButtonLink>
  );

  if (!block) {
    return (
      <Section id="development" page={page} title={SECTION_TITLE.development} description={`The training block: its dates and up to ${V3_MAX_CATEGORIES} focus areas, rated each week.`}>
        <Empty action={lock ? <LockedNote lock={lock} base={base} /> : newBlock}>No training block yet. Set the dates and up to {V3_MAX_CATEGORIES} things to work on.</Empty>
        {features.has("schedule") ? (
          <Link href={`${base}/week`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-practice hover:underline">
            <CalendarDays className="size-4" aria-hidden />
            This week&apos;s sessions
          </Link>
        ) : null}
        {others.length ? <OtherBlocks blocks={others} base={base} showReports={showReports} /> : null}
      </Section>
    );
  }

  const { progress } = block;
  const isCurrent = progress.phase === "current";
  const weeks = Array.from({ length: progress.totalWeeks }, (_, i) => i + 1);

  return (
    <Section
      id="development"
      page={page}
      title={SECTION_TITLE.development}
      description="The training block, week by week: everything planned each week, and how each focus area is trending."
      action={<EditLink href={`${base}/blocks/${block.id}`} label="Edit block" />}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="text-xl font-semibold tracking-tight">{block.name}</h3>
          <p className="text-sm text-ink-2 tabular">
            {day(block.startDate)} → {day(block.endDate)}
            <span className="text-ink-3">
              {" · "}
              {isCurrent ? (
                <span className="font-medium text-ink">
                  Week {progress.currentWeek} of {progress.totalWeeks}
                </span>
              ) : (
                <span className="font-medium text-practice">Starts {relativeDay(block.startDate, today)}</span>
              )}
            </span>
          </p>
        </div>
        {showReports && block.progress.phase !== "upcoming" ? (
          <Link href={`${base}/blocks/${block.id}/report`} className="-mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-practice hover:underline">
            <FileText className="size-4" aria-hidden />
            {isCurrent ? "End-of-block report (so far)" : "End-of-block report"}
          </Link>
        ) : null}

        <div>
          <h3 className="mb-2 font-semibold">Week by week</h3>
          <WeekTables
            weeks={blockWeeks(block, weekRows(week.sessions, block, week.now, base), today)}
            today={today}
            focusAreas={block.categories.map((c) => c.name)}
            showSessions={features.has("schedule")}
            canLog={week.canLog}
            weekHref={(monday) => (monday === startOfWeek(today) ? `${base}/week` : `${base}/week?week=${monday}`)}
            newSessionHref={week.canLog && features.has("schedule") ? (date) => `${base}/week/new?date=${date}` : null}
          />
          {features.has("schedule") ? null : (
            <p className="mt-2 text-xs text-ink-3">Planning sessions week by week, and leaving feedback on each one, is part of the Self-directed and GOE Directed plans.</p>
          )}
        </div>

        {block.categories.length > 0 ? (
          <div className="space-y-3">
            <h3 className="font-semibold">Trending</h3>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <caption className="sr-only">Focus areas, rated week by week</caption>
                <thead>
                  <tr className="border-b border-line bg-surface-2/50 text-left text-xs text-ink-3">
                    <th scope="col" className="px-3 py-2 font-medium">
                      Focus area
                    </th>
                    {weeks.map((w) => (
                      <th
                        key={w}
                        scope="col"
                        className={cn("px-1.5 py-2 text-center font-medium whitespace-nowrap", w === progress.currentWeek && "text-practice")}
                        aria-current={w === progress.currentWeek ? "date" : undefined}
                      >
                        Week {w}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.categories.map((cat) => (
                    <tr key={cat.id} className="border-b border-line last:border-0">
                      <th scope="row" className="px-3 py-2.5 text-left font-medium">
                        {cat.name}
                      </th>
                      {cat.weekly.map((w) => {
                        const missed = !w.trend && features.has("check_ins") && weekIsOver(progress, w.week);
                        const current = w.week === progress.currentWeek;
                        return (
                          <td key={w.week} className="px-1.5 py-2 text-center">
                            <TrendMark
                              trend={w.trend}
                              current={current}
                              missed={missed}
                              label={`${cat.name}, week ${w.week}: ${w.trend ? v3TrendName(w.trend) : missed ? "missed" : current ? "not rated yet" : "still to come"}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TrendLegend showGaps={features.has("check_ins")} />
          </div>
        ) : null}

        {/* Check-ins are done from the Check-ins tab, not here. */}
        {block.nextReview ? (
          <p className="text-xs text-ink-3">
            Next review: <span className="text-ink-2">{block.nextReview.label}</span> · {day(block.nextReview.date)} ({relativeDay(block.nextReview.date, today)})
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          {others.length ? <OtherBlocks blocks={others} base={base} showReports={showReports} /> : <p className="text-xs text-ink-3">No other blocks yet.</p>}
          {newBlock}
        </div>
      </div>
    </Section>
  );
}

function OtherBlocks({ blocks, base, showReports }: { blocks: V3BlockView[]; base: string; showReports: boolean }) {
  return (
    <div className="min-w-0 text-sm">
      <p className="text-xs font-medium text-ink-3">Other blocks</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {blocks.map((b) => {
          const badge = PHASE_BADGE[b.progress.phase];
          return (
            <li key={b.id} className="flex items-center gap-2">
              <Link href={`${base}/blocks/${b.id}`} className="text-ink-2 hover:text-ink hover:underline">
                {b.name}
              </Link>
              <Badge tone={badge.tone}>{badge.label}</Badge>
              <span className="text-xs text-ink-3 tabular">
                {formatDate(b.startDate)} – {formatDate(b.endDate)}
              </span>
              {showReports && b.progress.phase !== "upcoming" ? (
                <Link href={`${base}/blocks/${b.id}/report`} className="text-xs font-medium text-practice hover:underline" aria-label={`End-of-block report: ${b.name}`}>
                  Report
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PathwaysSection({
  plan,
  today,
  base,
  you,
  lock,
  steps,
}: {
  plan: V3Plan;
  today: string;
  base: string;
  you: boolean;
  lock: V3SetupStep | null;
  /** The most pressing goal and its action steps, under the roadmap. */
  steps: ReactNode;
}) {
  const p = plan.profile;
  const hasAim = Boolean(p?.aimTeam || p?.aimRole);
  const milestones = plan.milestones;
  return (
    <Section
      id="pathways"
      page={you ? "h1" : "h2"}
      title={SECTION_TITLE.pathways}
      description={
        you
          ? "Where you're aiming to be in about three years – which team, and what role in that team – and the road to get there."
          : "Where the player is aiming to be in about three years – which team, and what role in that team – and the road to get there."
      }
      action={you || lock ? null : <EditLink href={`${base}/roadmap`} />}
    >
      {hasAim || milestones.length ? (
        <div className="space-y-5">
          {hasAim ? (
            <div className="rounded-xl border border-accent/30 bg-accent-soft/40 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-accent">In about 3 years{p?.aimYear ? ` · by ${p.aimYear}` : ""}</p>
              <dl className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-ink-3">Team</dt>
                  <dd className="text-lg font-semibold leading-snug">{p?.aimTeam || <span className="text-sm font-normal text-ink-3">Not set</span>}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-3">Role in that team</dt>
                  <dd className="text-lg font-semibold leading-snug">{p?.aimRole || <span className="text-sm font-normal text-ink-3">Not set</span>}</dd>
                </div>
              </dl>
            </div>
          ) : null}
          <div>
            <h3 className="font-semibold">The road there</h3>
            <p className="mb-3 mt-0.5 text-sm text-ink-3">The next 6–12 months, one stage after another.</p>
            {milestones.length ? (
              <RoadmapFlow stages={milestones} today={today} aim={hasAim ? { team: p?.aimTeam ?? null, role: p?.aimRole ?? null, year: p?.aimYear ?? null } : null} />
            ) : (
              <p className="text-sm text-ink-3">
                {you ? "Your consultant will add the stages – trials, tournaments, teams to try out for." : "No stages yet – trials, tournaments, teams to try out for."}
              </p>
            )}
          </div>
        </div>
      ) : you ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-3">
          Your consultant maps this out with you: where you&apos;re aiming to be in about three years, and the road there over the next 6–12 months.
        </p>
      ) : (
        <Empty action={lock ? <LockedNote lock={lock} base={base} /> : <ButtonLink href={`${base}/roadmap`} size="sm">Set the roadmap</ButtonLink>}>
          Which team is the player aiming for in about three years, and what role in that team? Then the stages to get there over the next 6–12 months.
        </Empty>
      )}
      {steps}
    </Section>
  );
}

function GoalSteps({ horizon, goal, today }: { horizon: (typeof V3_GOAL_HORIZONS)[number]; goal: V3GoalView | undefined; today: string }) {
  const done = goal?.steps.filter((s) => s.doneAt).length ?? 0;
  const total = goal?.steps.length ?? 0;
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface-2/40 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-accent">{horizon.name}</p>
      {goal ? (
        <>
          <h3 className="mt-1.5 text-base font-semibold leading-snug">{goal.title}</h3>
          {goal.targetDate ? (
            <p className="mt-1 text-xs text-ink-3">
              By {dayWithYear(goal.targetDate)} ({relativeDay(goal.targetDate, today)})
            </p>
          ) : null}
          {total > 0 ? (
            <>
              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                  <div className="h-full rounded-full bg-good" style={{ width: `${(done / total) * 100}%` }} />
                </div>
                <p className="text-xs text-ink-3 tabular">
                  {done}/{total} done
                </p>
              </div>
              {/* Open steps first (with their due dates); finished ones fold away. */}
              <ol className="mt-3 space-y-2.5">
                {goal.steps.map((s, i) =>
                  s.doneAt ? null : (
                    <StepToggle
                      key={s.id}
                      stepId={s.id}
                      number={i + 1}
                      text={s.text}
                      done={false}
                      canEdit
                      due={
                        s.dueDate
                          ? s.dueDate < today
                            ? { label: `Overdue · was due ${day(s.dueDate)}`, overdue: true }
                            : { label: `Due ${day(s.dueDate)} (${relativeDay(s.dueDate, today)})`, overdue: false }
                          : null
                      }
                    />
                  ),
                )}
              </ol>
              {done > 0 ? (
                <details className="mt-3 group">
                  <summary className="cursor-pointer list-none text-xs font-medium text-ink-3 hover:text-ink">
                    <span className="group-open:hidden">Show done ({done})</span>
                    <span className="hidden group-open:inline">Hide done</span>
                  </summary>
                  <ol className="mt-2 space-y-2.5">
                    {goal.steps.map((s, i) => (s.doneAt ? <StepToggle key={s.id} stepId={s.id} number={i + 1} text={s.text} done canEdit /> : null))}
                  </ol>
                </details>
              ) : null}
            </>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-3">
              <CircleDashed className="size-4" aria-hidden />
              No steps yet.
            </p>
          )}
        </>
      ) : (
        <p className="mt-1.5 text-sm text-ink-3">{horizon.hint} Not set yet.</p>
      )}
    </div>
  );
}

/** Under the roadmap: the most pressing goal, and the action steps to get there. */
/** Under the roadmap, highlighted: the most pressing goal, and the action steps to get there. */
function PressingGoal({
  plan,
  today,
  base,
  inPlan,
  lock,
  canEdit,
}: {
  plan: V3Plan;
  today: string;
  base: string;
  inPlan: boolean;
  lock: V3SetupStep | null;
  /** The consultant sets the goal and its steps; the player ticks steps off. */
  canEdit: boolean;
}) {
  const pressing = V3_GOAL_HORIZONS[0];
  const goal = plan.goals[pressing.key];
  const stage = plan.milestones.find((m) => m.pressing);
  return (
    <div className="mt-5 rounded-2xl border border-accent/50 bg-accent-soft/25 p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Most pressing goal and action steps</h3>
          <p className="mt-0.5 text-sm text-ink-3">
            {stage ? (
              <>
                On the road to <span className="font-medium text-ink-2">{stage.title}</span> ({dayWithYear(stage.date)}).{" "}
              </>
            ) : null}
            What has to happen, step by step. Tick each step off when it&apos;s done.
          </p>
        </div>
        {canEdit && !lock && goal ? <EditLink href={`${base}/goals`} /> : null}
      </div>
      {inPlan ? null : (
        <p className="mb-3 text-xs text-ink-3">
          Not part of the free profile – the player can&apos;t see these. They&apos;ll show up for them if they move to a paid plan.
        </p>
      )}
      {goal ? (
        <GoalSteps horizon={pressing} goal={goal} today={today} />
      ) : canEdit ? (
        <Empty action={lock ? <LockedNote lock={lock} base={base} /> : <ButtonLink href={`${base}/goals`} size="sm">Add action steps</ButtonLink>}>
          Set the most pressing goal, then break it into steps.
        </Empty>
      ) : (
        <p className="text-sm text-ink-3">Your consultant will set your most pressing goal with you, and the steps to get there.</p>
      )}
    </div>
  );
}

interface ViewProps {
  plan: V3Plan;
  today: string;
  base: string;
  viewerRole: Role;
}

/** The dashboard: the setup guide (until everything's set up), then Identity – the Player Profile and archetype. */
export function DashboardView({
  plan,
  today,
  base,
  viewerRole,
  profile,
  stepsInPlan = true,
}: ViewProps & {
  /** The Player Profile card: About me and the photo. */
  profile: PlayerProfileData;
  /** False when the player's own plan has no action steps (the free profile). */
  stepsInPlan?: boolean;
}) {
  const steps = v3PlanSetupSteps(plan);
  return (
    <div className="space-y-4">
      <GettingStarted steps={stepsInPlan ? steps : steps.filter((s) => s.key !== "steps")} base={base} you={viewerRole === "athlete"} />
      <IdentitySection plan={plan} base={base} you={viewerRole === "athlete"} today={today} profile={profile} />
    </div>
  );
}

/** The Player Development page: the training block, week by week. */
export function DevelopmentView({
  plan,
  today,
  base,
  viewerRole,
  features,
  week,
}: ViewProps & {
  features: ReadonlySet<Feature>;
  /** Sessions for the weekly tables. */
  week: WeekData;
}) {
  // Each part opens once the one before it is done (anything already filled in stays open).
  const steps = v3PlanSetupSteps(plan);
  return (
    <TrainingBlockSection
      plan={plan}
      today={today}
      base={base}
      features={features}
      lock={v3SetupLock(steps, "block")}
      week={week}
      page={viewerRole === "athlete" ? "h1" : "h2"}
    />
  );
}

/** The Pathways page: the 3-year aim, the roadmap, and the most pressing goal with its action steps. */
export function PathwaysView({
  plan,
  today,
  base,
  viewerRole,
  features,
  stepsInPlan = true,
}: ViewProps & {
  features: ReadonlySet<Feature>;
  /** False when the player's own plan has no action steps (the free profile). */
  stepsInPlan?: boolean;
}) {
  const steps = v3PlanSetupSteps(plan);
  return (
    <PathwaysSection
      plan={plan}
      today={today}
      base={base}
      you={viewerRole === "athlete"}
      lock={v3SetupLock(steps, "roadmap")}
      steps={
        features.has("action_steps") ? (
          <PressingGoal plan={plan} today={today} base={base} inPlan={stepsInPlan} lock={v3SetupLock(steps, "steps")} canEdit={viewerRole === "coach"} />
        ) : null
      }
    />
  );
}
