import { BellRing, CalendarPlus, ChevronLeft, ChevronRight, NotebookPen, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell/app-shell";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SavedNotice } from "@/components/v3/saved-notice";
import { CONFIDENCE_LABELS, FEELING_LABELS, SESSION_TYPE_META, reminderDelayText } from "@/config/schedule";
import { isManagedPlayer } from "@/lib/managed-player";
import { V3_VERSION_LABEL } from "@/config/v3";
import type { Role, SessionType } from "@/db/schema";
import { addDays, formatDate, formatTimeRange, isIsoDate, startOfWeek, weekDates } from "@/lib/dates";
import { cn } from "@/lib/cn";
import {
  blockForDate,
  getMobileNumber,
  getScheduleBlocks,
  getSession,
  getSessionsBetween,
  hoursByCategory,
  previousWeekCount,
  type ScheduleBlock,
  type WeekSession,
} from "@/lib/schedule/data";
import { targetProgress } from "@/lib/report/summary";
import { formatHours } from "@/lib/schedule/time";
import { sessionLengthHours, sessionStatus, suggestedHours, weekFromParam, weekLabel, type SessionStatus } from "@/lib/schedule/week";
import { viewerFeatures } from "@/lib/tiers";
import { viewerNow } from "@/lib/today";
import { LogForm } from "./log-form";
import { SessionForm } from "./session-form";
import { CopyLastWeekButton, DeleteSessionButtons, MobileNumberForm } from "./small-forms";

/**
 * Page bodies for the weekly schedule, shared by the player's routes
 * (/athlete/week/…) and the coach's read-only view (/coach/athletes/[id]/week/…).
 * Callers check access before rendering these.
 */

const TYPE_BAR: Record<SessionType, string> = { workout: "bg-accent", training: "bg-good", game: "bg-warn" };

async function clock() {
  return viewerNow();
}

function sessionName(s: { title: string | null; type: SessionType }) {
  return s.title || SESSION_TYPE_META[s.type].label;
}

function dayLabel(date: string) {
  return formatDate(date, { weekday: "short", day: "numeric", month: "short" });
}

function StatusPill({ status, hours, canLog }: { status: SessionStatus; hours: number; canLog: boolean }) {
  switch (status) {
    case "to_log":
      return canLog ? (
        <span className="shrink-0 rounded-full bg-accent-fill px-3 py-1 text-xs font-semibold text-on-accent">Log it</span>
      ) : (
        <Badge tone="warn" className="shrink-0">
          Not logged
        </Badge>
      );
    case "logged":
      return (
        <Badge tone="good" className="shrink-0">
          Logged{hours > 0 ? ` · ${formatHours(hours)}` : ""}
        </Badge>
      );
    case "skipped":
      return <Badge className="shrink-0">Didn&apos;t happen</Badge>;
    default:
      return <span className="shrink-0 text-xs text-ink-3">Planned</span>;
  }
}

function SessionRow({ session, href, status, canLog, focusNames }: { session: WeekSession; href: string; status: SessionStatus; canLog: boolean; focusNames: string[] }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 py-2.5 pl-2 pr-3 transition-colors hover:border-line-strong hover:bg-surface-2"
    >
      <span aria-hidden className={cn("w-1 self-stretch rounded-full", TYPE_BAR[session.type])} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-sm font-medium leading-snug text-ink">{sessionName(session)}</span>
        <span className="block truncate text-xs text-ink-3">
          {formatTimeRange(session.startTime, session.endTime)} · {SESSION_TYPE_META[session.type].label}
          {focusNames.length ? ` · ${focusNames.join(", ")}` : ""}
        </span>
      </span>
      <StatusPill status={status} hours={session.totalHours} canLog={canLog} />
    </Link>
  );
}

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "warn" }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
      <p className={cn("text-lg font-semibold tabular", tone === "warn" ? "text-warn" : "text-ink")}>{value}</p>
      <p className="text-xs text-ink-3">{label}</p>
    </div>
  );
}

function HoursCard({ block, week, total, reportHref }: { block: ScheduleBlock; week: Map<string, number>; total: Map<string, number>; reportHref: string | null }) {
  const sum = (m: Map<string, number>) => block.categories.reduce((n, c) => n + (m.get(c.id) ?? 0), 0);
  const show = (n: number) => (n > 0 ? formatHours(n) : "–");
  const targetTotal = block.categories.reduce((n, c) => n + (c.targetHours ?? 0), 0);
  return (
    <Card>
      <CardHeader title="Hours on your focus areas" description={`${block.name} · ${formatDate(block.startDate)} – ${formatDate(block.endDate)}`} />
      <div className="px-5 pb-5 pt-3">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-3">
              <th className="pb-2 font-medium">Focus area</th>
              <th className="pb-2 text-right font-medium">This week</th>
              <th className="pb-2 text-right font-medium">This block</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {block.categories.map((c) => {
              const done = total.get(c.id) ?? 0;
              const progress = targetProgress(done, c.targetHours);
              return (
                <tr key={c.id}>
                  <td className="py-2 pr-2">
                    {c.name}
                    {progress ? (
                      <span className="mt-1 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-accent-track" aria-hidden>
                        <span className={cn("block h-full rounded-full", progress.percent >= 100 ? "bg-good" : "bg-accent")} style={{ width: `${progress.fraction * 100}%` }} />
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2 text-right align-top tabular">{show(week.get(c.id) ?? 0)}</td>
                  <td className="py-2 text-right align-top tabular">
                    {c.targetHours ? (
                      <>
                        {show(done)} <span className="text-ink-3">of {formatHours(c.targetHours)}</span>
                      </>
                    ) : (
                      show(done)
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-strong font-semibold">
              <td className="pt-2">Total</td>
              <td className="pt-2 text-right tabular">{show(sum(week))}</td>
              <td className="pt-2 text-right tabular">
                {show(sum(total))}
                {targetTotal > 0 ? <span className="font-normal text-ink-3"> of {formatHours(targetTotal)}</span> : null}
              </td>
            </tr>
          </tfoot>
        </table>
        {reportHref ? (
          <Link href={reportHref} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
            Full end-of-block report
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
    </Card>
  );
}

export async function WeekBody({
  athleteId,
  viewerRole,
  base,
  weekParam,
  saved,
}: {
  athleteId: string;
  viewerRole: Role;
  /** This athlete's week page in the viewer's area. */
  base: string;
  weekParam?: string | string[];
  saved?: string | string[];
}) {
  // A consultant plans and logs the week for a player they manage; otherwise it's the player's job.
  const managed = await isManagedPlayer(athleteId);
  const canEdit = viewerRole === "athlete" || managed;
  const now = await clock();
  const monday = weekFromParam(weekParam, now.date);
  const days = weekDates(monday);
  const sunday = days[6];
  const isCurrent = monday === startOfWeek(now.date);

  const [sessions, blocks, prevCount, phone, features] = await Promise.all([
    getSessionsBetween(athleteId, monday, sunday),
    getScheduleBlocks(athleteId),
    canEdit ? previousWeekCount(athleteId, monday) : Promise.resolve(0),
    canEdit ? getMobileNumber(athleteId) : Promise.resolve(null),
    viewerFeatures({ role: viewerRole }, athleteId),
  ]);
  const reminders = canEdit && !managed && features.has("reminders");
  const weekBlocks = blocks.filter((b) => b.startDate <= sunday && b.endDate >= monday && b.categories.length > 0);
  const [weekHours, ...blockHours] = await Promise.all([
    hoursByCategory(athleteId, monday, sunday),
    ...weekBlocks.map((b) => hoursByCategory(athleteId, b.startDate, b.endDate)),
  ]);

  const categoryName = new Map(blocks.flatMap((b) => b.categories.map((c) => [c.id, c.name] as const)));
  const withStatus = sessions.map((s) => ({ session: s, status: sessionStatus(s, now) }));
  const toLog = withStatus.filter((s) => s.status === "to_log").length;
  const loggedHours = sessions.reduce((n, s) => n + s.totalHours, 0);
  const addDate = isCurrent ? now.date : monday;

  return (
    <>
      {canEdit ? (
        <PageHeader
          eyebrow={V3_VERSION_LABEL}
          title={isCurrent ? "This week" : `Week of ${formatDate(monday, { day: "numeric", month: "long" })}`}
          description={
            managed
              ? "Plan their workouts, training and games for the week. After each one, log the hours and how it went."
              : "Plan your workouts, training and games for the week. After each one, log your hours and how it went."
          }
          action={
            <ButtonLink href={`${base}/new?date=${addDate}`}>
              <Plus className="size-4" aria-hidden />
              Add session
            </ButtonLink>
          }
        />
      ) : null}
      <SavedNotice saved={saved} />
      {reminders && !phone ? <MobileNumberPrompt /> : null}

      <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-1.5 py-1.5">
        <Link
          href={`${base}?week=${addDays(monday, -7)}`}
          aria-label="Previous week"
          className="flex size-10 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <div className="text-center">
          <p className="text-sm font-semibold">{weekLabel(monday, sunday)}</p>
          {isCurrent ? (
            <p className="text-xs text-ink-3">This week</p>
          ) : (
            <Link href={base} className="text-xs font-medium text-accent hover:underline">
              Back to this week
            </Link>
          )}
        </div>
        <Link
          href={`${base}?week=${addDays(monday, 7)}`}
          aria-label="Next week"
          className="flex size-10 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
        >
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>

      {sessions.length > 0 ? (
        <div className="mb-4 grid grid-cols-3 gap-2">
          <Stat label={sessions.length === 1 ? "session" : "sessions"} value={sessions.length} />
          <Stat label="to log" value={toLog} tone={toLog > 0 ? "warn" : undefined} />
          <Stat label="logged" value={loggedHours > 0 ? formatHours(loggedHours) : "0 h"} />
        </div>
      ) : (
        <Card className="mb-4 border-accent/40 p-5">
          <p className="font-medium">{canEdit ? "Nothing planned for this week yet." : "Nothing planned for this week."}</p>
          {canEdit ? (
            <>
              <p className="mt-1 text-sm text-ink-3">
                Add your workouts, training sessions and games{prevCount > 0 ? " – or start from last week and change what's different" : ""}.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {prevCount > 0 ? <CopyLastWeekButton athleteId={athleteId} weekStart={monday} count={prevCount} primary /> : null}
                <ButtonLink href={`${base}/new?date=${addDate}`} variant={prevCount > 0 ? "secondary" : "primary"}>
                  <CalendarPlus className="size-4" aria-hidden />
                  Add a session
                </ButtonLink>
              </div>
            </>
          ) : null}
        </Card>
      )}

      <Card className="mb-4">
        <ul className="divide-y divide-line">
          {days.map((date) => {
            const mine = withStatus.filter((s) => s.session.date === date);
            const isToday = date === now.date;
            return (
              <li key={date} className={cn("flex gap-3 px-3 py-3 sm:px-4", isToday && "bg-accent-soft/40")} aria-label={formatDate(date, { weekday: "long", day: "numeric", month: "long" })}>
                <div className="w-11 shrink-0 pt-1 text-center">
                  <p className={cn("text-[11px] font-medium uppercase tracking-wide", isToday ? "text-accent" : "text-ink-3")}>
                    {formatDate(date, { weekday: "short" })}
                  </p>
                  <p className={cn("text-lg font-semibold leading-tight tabular", isToday ? "text-accent" : "text-ink")}>{formatDate(date, { day: "numeric" })}</p>
                  {isToday ? <p className="text-[10px] font-semibold uppercase text-accent">Today</p> : null}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {mine.length ? (
                    mine.map(({ session, status }) => (
                      <SessionRow
                        key={session.id}
                        session={session}
                        href={`${base}/${session.id}`}
                        status={status}
                        canLog={canEdit}
                        focusNames={session.plannedCategoryIds.map((id) => categoryName.get(id)).filter((n): n is string => Boolean(n))}
                      />
                    ))
                  ) : (
                    <p className="py-2.5 text-sm text-ink-3">Nothing planned</p>
                  )}
                </div>
                {canEdit ? (
                  <Link
                    href={`${base}/new?date=${date}`}
                    aria-label={`Add a session on ${dayLabel(date)}`}
                    className="-mr-1 flex size-10 shrink-0 items-center justify-center self-start rounded-lg text-ink-3 hover:bg-surface-2 hover:text-accent sm:mr-0"
                  >
                    <Plus className="size-5" aria-hidden />
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="space-y-4">
        {weekBlocks.length ? (
          weekBlocks.map((b, i) => (
            <HoursCard
              key={b.id}
              block={b}
              week={weekHours}
              total={blockHours[i]}
              reportHref={features.has("reports") ? `${base.replace(/\/week$/, "")}/blocks/${b.id}/report` : null}
            />
          ))
        ) : (
          <Card className="p-5 text-sm text-ink-3">
            Hours add up against the focus areas in a training block, and this week isn&apos;t inside one.
            {canEdit ? (
              <>
                {" "}
                <Link href={`${base.replace(/\/week$/, "")}/blocks/new`} className="font-medium text-accent hover:underline">
                  Set up a training block
                </Link>
              </>
            ) : null}
          </Card>
        )}

        {canEdit ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {reminders ? (
              <Link href="/athlete/reminders" className="inline-flex items-center gap-2 rounded-lg px-1 py-2 text-sm text-ink-2 hover:text-ink">
                <BellRing className="size-4 shrink-0 text-accent" aria-hidden />
                <span>
                  Reminders by email and text, {reminderDelayText()} after each session <span className="text-accent">Details</span>
                </span>
              </Link>
            ) : (
              <span />
            )}
            {sessions.length > 0 && prevCount > 0 ? <CopyLastWeekButton athleteId={athleteId} weekStart={monday} count={prevCount} /> : null}
          </div>
        ) : null}
      </div>
    </>
  );
}

/** Shown to a player who hasn't added a mobile number yet – reminders are texted as well as emailed. */
export function MobileNumberPrompt() {
  return (
    <Card className="mb-4 border-warn/50 p-5">
      <p className="flex items-center gap-2 font-medium">
        <BellRing className="size-4 text-warn" aria-hidden />
        Add your mobile number
      </p>
      <p className="mt-1 mb-3 text-sm text-ink-3">
        Session reminders come by text as well as email, {reminderDelayText()} after each session ends.
      </p>
      <MobileNumberForm phone={null} compact />
    </Card>
  );
}

function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
      <ChevronLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

async function loadSession(sessionId: string, athleteId: string) {
  const session = await getSession(sessionId);
  if (!session || session.athleteId !== athleteId) notFound();
  const blocks = await getScheduleBlocks(athleteId);
  return { session, blocks, block: blockForDate(blocks, session.date) };
}

function LogSummary({ session, categories }: { session: WeekSession; categories: ScheduleBlock["categories"] }) {
  const log = session.log;
  if (!log) {
    return (
      <Card>
        <EmptyState icon={NotebookPen} title="Not logged yet">
          The player hasn&apos;t logged this session yet.
        </EmptyState>
      </Card>
    );
  }
  const row = (label: string, value: ReactNode) => (
    <div className="py-3">
      <dt className="text-xs font-medium text-ink-3">{label}</dt>
      <dd className="mt-1 whitespace-pre-line text-sm text-ink">{value}</dd>
    </div>
  );
  return (
    <Card>
      <CardHeader title="Session log" action={log.completed ? <Badge tone="good">Done</Badge> : <Badge>Didn&apos;t happen</Badge>} />
      <dl className="divide-y divide-line px-5 pb-2">
        {log.completed && categories.length
          ? row(
              "Hours",
              <ul className="space-y-1">
                {categories.map((c) => {
                  const h = session.hours.find((x) => x.categoryId === c.id)?.hours ?? 0;
                  return (
                    <li key={c.id} className="flex justify-between gap-3">
                      <span>{c.name}</span>
                      <span className="tabular text-ink-2">{h > 0 ? formatHours(h) : "–"}</span>
                    </li>
                  );
                })}
              </ul>,
            )
          : null}
        {log.howItWent ? row("How it went", log.howItWent) : null}
        {log.feeling ? row("How they felt", FEELING_LABELS[log.feeling - 1]) : null}
        {log.confidence ? row("Confidence", CONFIDENCE_LABELS[log.confidence - 1]) : null}
        {log.notes ? row("Anything else", log.notes) : null}
      </dl>
    </Card>
  );
}

export async function SessionBody({ sessionId, athleteId, viewerRole, base }: { sessionId: string; athleteId: string; viewerRole: Role; base: string }) {
  const [{ session, block }, now, managed] = await Promise.all([loadSession(sessionId, athleteId), clock(), isManagedPlayer(athleteId)]);
  const canEdit = viewerRole === "athlete" || managed;
  const categories = block?.categories ?? [];
  const status = sessionStatus(session, now);
  const focusNames = session.plannedCategoryIds.map((id) => categories.find((c) => c.id === id)?.name).filter((n): n is string => Boolean(n));
  const back = `${base}?week=${startOfWeek(session.date)}`;

  return (
    <>
      <div className="mb-6">
        <BackLink href={back}>Back to the week</BackLink>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={SESSION_TYPE_META[session.type].tone}>{SESSION_TYPE_META[session.type].label}</Badge>
              {block ? <span className="text-xs text-ink-3">{block.name}</span> : null}
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">{sessionName(session)}</h1>
            <p className="mt-1 text-sm text-ink-3">
              {formatDate(session.date, { weekday: "long", day: "numeric", month: "long" })} · {formatTimeRange(session.startTime, session.endTime)}
              {focusNames.length ? ` · ${focusNames.join(", ")}` : ""}
            </p>
          </div>
          {canEdit ? (
            <ButtonLink href={`${base}/${session.id}/edit`} variant="secondary" size="sm">
              <Pencil className="size-4" aria-hidden />
              Edit
            </ButtonLink>
          ) : null}
        </div>
      </div>

      {canEdit ? (
        <>
          {status === "planned" ? (
            <p className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-3">
              {managed
                ? "This session hasn't finished yet. You can log it now, or come back once it's over."
                : `This session hasn't finished yet. You can log it now – otherwise you'll get a reminder ${reminderDelayText()} after it ends.`}
            </p>
          ) : null}
          <LogForm
            sessionId={session.id}
            categories={categories}
            initialHours={suggestedHours(session, categories.map((c) => c.id), session.log ? session.hours : null)}
            lengthHours={sessionLengthHours(session.startTime, session.endTime)}
            defaults={session.log}
            cancelHref={back}
          />
        </>
      ) : (
        <LogSummary session={session} categories={categories} />
      )}
    </>
  );
}

export async function SessionEditBody({ sessionId, athleteId, base }: { sessionId: string; athleteId: string; base: string }) {
  const [{ session, blocks }, managed] = await Promise.all([loadSession(sessionId, athleteId), isManagedPlayer(athleteId)]);
  const back = `${base}/${session.id}`;
  return (
    <>
      <div className="mb-6">
        <BackLink href={back}>Back to the session</BackLink>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Edit session</h1>
        {session.seriesId ? <p className="mt-1 text-sm text-ink-3">This session repeats weekly. Changes here only affect this week.</p> : null}
      </div>
      <SessionForm
        athleteId={athleteId}
        sessionId={session.id}
        blocks={blocks}
        defaults={{
          date: session.date,
          startTime: session.startTime,
          endTime: session.endTime,
          type: session.type,
          title: session.title,
          plannedCategoryIds: session.plannedCategoryIds,
        }}
        cancelHref={back}
        managed={managed}
      />
      <div className="mt-8 border-t border-line pt-4">
        <DeleteSessionButtons sessionId={session.id} repeats={Boolean(session.seriesId)} />
      </div>
    </>
  );
}

export async function NewSessionBody({ athleteId, base, dateParam }: { athleteId: string; base: string; dateParam?: string | string[] }) {
  const [blocks, now, managed] = await Promise.all([getScheduleBlocks(athleteId), clock(), isManagedPlayer(athleteId)]);
  const date = typeof dateParam === "string" && isIsoDate(dateParam) ? dateParam : now.date;
  const back = `${base}?week=${startOfWeek(date)}`;
  return (
    <>
      <div className="mb-6">
        <BackLink href={back}>Back to the week</BackLink>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Add a session</h1>
        <p className="mt-1 text-sm text-ink-3">
          {managed ? "A workout, training session or game. Log it once it's over." : "A workout, training session or game. You'll get a reminder to log it once it's over."}
        </p>
      </div>
      <SessionForm
        athleteId={athleteId}
        blocks={blocks}
        defaults={{ date, startTime: "17:00", endTime: "18:00", type: "training", title: null, plannedCategoryIds: [] }}
        cancelHref={back}
        managed={managed}
      />
    </>
  );
}
