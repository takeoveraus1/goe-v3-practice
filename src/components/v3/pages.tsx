import { ChevronLeft, Lock, NotebookPen } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { Role } from "@/db/schema";
import { addDays, formatDate } from "@/lib/dates";
import { today as getToday, viewerNow } from "@/lib/today";
import { v3StartedWeeks, v3WeekRange } from "@/lib/v3/blocks";
import { getV3Plan, type V3Plan } from "@/lib/v3/data";
import { V3_SETUP_HREF, v3PlanSetupSteps, v3SetupLock, type V3SetupStepKey } from "@/lib/v3/setup";
import { CheckInHistory } from "./check-in-history";
import { V3BlockForm, type V3BlockDefaults } from "./forms/block-form";
import { V3CheckInForm } from "./forms/check-in-form";
import { isManagedPlayer } from "@/lib/managed-player";
import { DeleteBlockButton } from "./forms/delete-block-button";
import { V3GoalsForm, type V3GoalDefaults } from "./forms/goals-form";
import { V3ProfileForm } from "./forms/profile-form";
import { V3RoadmapForm } from "./forms/roadmap-form";
import { CheckInStatusLine, PlanView, Section } from "./plan-view";
import { ContactsHome } from "@/components/contacts/contacts-home";
import { SECTION_TITLE } from "@/config/dashboard";
import { db } from "@/db";
import { showsContactRegister } from "@/lib/contacts-data";
import { getPhotoUrl } from "@/lib/photo-data";
import { getSessionsBetween } from "@/lib/schedule/data";
import { getPlayerDetails } from "@/lib/player-details-data";
import { SavedNotice } from "./saved-notice";
import { getAthleteTier, viewerFeatures } from "@/lib/tiers";
import { hasFeature } from "@/config/tiers";
import { V3_DEFAULT_BLOCK_WEEKS } from "@/config/v3";
import { blockDatesFor } from "@/lib/v3/blocks";

/**
 * Page bodies shared by the athlete's routes (/athlete/…) and the coach's
 * (/coach/athletes/[id]/…). Callers check access before rendering these.
 */

interface BodyProps {
  athleteId: string;
  /** The plan page for this athlete in the viewer's area. */
  base: string;
}

async function loadPlan(athleteId: string) {
  const today = await getToday();
  const plan = await getV3Plan(athleteId, today);
  if (!plan) notFound();
  return { plan, today };
}

function EditHeader({ base, title, description, action, backLabel = "Back to the dashboard" }: { base: string; title: string; description?: ReactNode; action?: ReactNode; backLabel?: string }) {
  return (
    <div className="mb-6">
      <Link href={base} className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        {backLabel}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description ? <p className="mt-1 max-w-2xl text-sm text-ink-3">{description}</p> : null}
        </div>
        {action}
      </div>
    </div>
  );
}

export async function PlanBody({
  athleteId,
  base,
  viewerRole,
  saved,
  header,
  footer,
}: BodyProps & { viewerRole: Role; saved?: string | string[]; header?: (plan: Awaited<ReturnType<typeof loadPlan>>) => ReactNode; footer?: ReactNode }) {
  const [loaded, features, managed, tier, details, photo, now] = await Promise.all([
    loadPlan(athleteId),
    viewerFeatures({ role: viewerRole }, athleteId),
    isManagedPlayer(athleteId),
    getAthleteTier(athleteId),
    getPlayerDetails(athleteId),
    getPhotoUrl(athleteId),
    viewerNow(),
  ]);
  // The weekly tables in Player Development: the sessions in the block on show.
  const block = loaded.plan.currentBlock ?? loaded.plan.nextBlock;
  const sessions = block && features.has("schedule") ? await getSessionsBetween(athleteId, block.startDate, block.endDate) : [];
  // The free profile has no action steps. Its consultant can still see them, with a note.
  const stepsInPlan = managed || hasFeature(tier, "action_steps");
  return (
    <>
      {header ? header(loaded) : null}
      <SavedNotice saved={saved} />
      <PlanView
        plan={loaded.plan}
        today={loaded.today}
        base={base}
        viewerRole={viewerRole}
        features={features}
        stepsInPlan={stepsInPlan}
        // A player's details are theirs; a consultant changes them only for players they manage.
        profile={{ name: loaded.plan.athlete.name, details, photo, editHref: viewerRole === "athlete" || managed ? `${base}/about` : null }}
        // Players leave feedback on their own sessions; a consultant does it for players they manage.
        week={{ sessions, now, canLog: viewerRole === "athlete" || managed }}
      />
      <ContactRegisterSection athleteId={athleteId} base={base} viewerRole={viewerRole} managed={managed} included={hasFeature(tier, "contacts")} />
      {footer}
    </>
  );
}

/**
 * The dashboard's last section: the player's contacts list. Players see it
 * when their plan has it, or when they kept a list from before; a consultant
 * always sees it, and keeps it for the players they manage.
 */
async function ContactRegisterSection({
  athleteId,
  base,
  viewerRole,
  managed,
  included,
}: {
  athleteId: string;
  base: string;
  viewerRole: Role;
  managed: boolean;
  included: boolean;
}) {
  const you = viewerRole === "athlete";
  if (you && !(await showsContactRegister(athleteId, included))) return null;
  const player = await db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, athleteId) });
  return (
    <Section
      id="contacts"
      title={SECTION_TITLE.contacts}
      description={
        you
          ? "Your list of coaches, scouts, recruiters and trainers. Add to it, keep it up to date, and note when you were last in touch. Your consultant can see it too."
          : managed
            ? "Their list of coaches, scouts, recruiters and trainers. Add people, keep it up to date, and note when they were last in touch."
            : "The player's list of coaches, scouts, recruiters and trainers. They keep it themselves – you can see it and download it."
      }
    >
      <ContactsHome
        athleteId={athleteId}
        base={`${base}/contacts`}
        canEdit={you ? included : managed}
        locked={you && !included}
        forConsultant={!you}
        playerName={player?.name ?? "This player"}
        params={{}}
        embedded
      />
    </Section>
  );
}

export async function ProfileEditBody({ athleteId, base }: BodyProps) {
  const { plan } = await loadPlan(athleteId);
  return (
    <>
      <EditHeader base={base} title="Identity" description="An archetype is just a label here – there's no scoring behind it. Add where things are at right now." />
      <V3ProfileForm
        athleteId={athleteId}
        cancelHref={base}
        defaults={{
          primaryArchetype: plan.profile?.primaryArchetype ?? null,
          secondaryArchetype: plan.profile?.secondaryArchetype ?? null,
          contexts: plan.profile?.contexts ?? [],
          contextNote: plan.profile?.contextNote ?? null,
        }}
      />
    </>
  );
}

/** In place of a part of the plan that can't be started yet: what to do first. */
function setupLocked(plan: V3Plan, key: V3SetupStepKey, base: string, title: string): ReactNode | null {
  const lock = v3SetupLock(v3PlanSetupSteps(plan), key);
  if (!lock) return null;
  return (
    <>
      <EditHeader base={base} title={title} />
      <Card className="max-w-lg p-6 text-center sm:p-8">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-surface-2 text-ink-3">
          <Lock className="size-5" aria-hidden />
        </span>
        <h2 className="mt-4 text-lg font-semibold">Do {lock.label} first</h2>
        <p className="mt-2 text-sm text-ink-3">
          The plan is set up in order, one part at a time. {title} opens once {lock.label} is done.
        </p>
        <ButtonLink href={`${base}${V3_SETUP_HREF[lock.key]}`} className="mt-5">
          Go to {lock.label}
        </ButtonLink>
      </Card>
    </>
  );
}

export async function GoalsEditBody({ athleteId, base }: BodyProps) {
  const { plan } = await loadPlan(athleteId);
  const locked = setupLocked(plan, "steps", base, "Action Steps");
  if (locked) return locked;
  const defaults: Record<string, V3GoalDefaults> = {};
  for (const goal of Object.values(plan.goals)) {
    if (!goal) continue;
    defaults[goal.horizon] = {
      title: goal.title,
      detail: goal.detail,
      targetDate: goal.targetDate,
      steps: goal.steps.map((s) => ({ id: s.id, text: s.text, done: Boolean(s.doneAt), dueDate: s.dueDate })),
    };
  }
  return (
    <>
      <EditHeader base={base} title="Action Steps" description="The most pressing goal (and a longer-term one if you like), broken into steps, in order. Tick steps off on the dashboard." />
      <V3GoalsForm athleteId={athleteId} cancelHref={base} defaults={defaults} />
    </>
  );
}

export async function RoadmapEditBody({ athleteId, base }: BodyProps) {
  const { plan, today } = await loadPlan(athleteId);
  const locked = setupLocked(plan, "roadmap", base, "Pathways");
  if (locked) return locked;
  return (
    <>
      <EditHeader base={base} title="Pathways" description="Where the player is aiming to be in about three years – which team, and what role in that team – and the stages of the next 6–12 months that get them there." />
      <V3RoadmapForm
        athleteId={athleteId}
        cancelHref={base}
        thisYear={Number(today.slice(0, 4))}
        aim={{ team: plan.profile?.aimTeam ?? null, role: plan.profile?.aimRole ?? null, year: plan.profile?.aimYear ?? null }}
        defaults={plan.milestones.map((m) => ({ date: m.date, title: m.title, detail: m.detail, pressing: m.pressing }))}
      />
    </>
  );
}

export async function BlockEditBody({ athleteId, base, blockId }: BodyProps & { blockId: string | null }) {
  const { plan, today } = await loadPlan(athleteId);

  if (blockId) {
    const block = plan.blocks.find((b) => b.id === blockId);
    if (!block) notFound();
    const defaults: V3BlockDefaults = {
      id: block.id,
      name: block.name,
      startDate: block.startDate,
      endDate: block.endDate,
      notes: block.notes,
      reviewPoints: block.reviewPoints,
      categories: block.categories.map((c) => ({ id: c.id, name: c.name, detail: c.detail, targetHours: c.targetHours })),
    };
    return (
      <>
        <EditHeader base={base} title={`Edit ${block.name}`} action={<DeleteBlockButton athleteId={athleteId} blockId={block.id} name={block.name} />} />
        <V3BlockForm athleteId={athleteId} defaults={defaults} cancelHref={base} />
      </>
    );
  }

  const locked = setupLocked(plan, "block", base, "Player Development");
  if (locked) return locked;

  // A new block starts the Monday after the last one finishes (or this week's Monday), and runs four weeks.
  const last = plan.blocks.at(-1);
  const dayAfterLast = last ? addDays(last.endDate, 1) : today;
  const { startDate, endDate } = blockDatesFor(dayAfterLast > today ? dayAfterLast : today, V3_DEFAULT_BLOCK_WEEKS);
  const defaults: V3BlockDefaults = {
    id: null,
    name: "",
    startDate,
    endDate,
    notes: null,
    reviewPoints: [],
    categories: last ? last.categories.map((c) => ({ id: null, name: c.name, detail: c.detail, targetHours: c.targetHours })) : [],
  };
  return (
    <>
      <EditHeader base={base} title="New training block" description="When it starts, when it finishes, when it gets reviewed, and up to four focus areas." />
      <V3BlockForm athleteId={athleteId} defaults={defaults} cancelHref={base} carriedFrom={last?.name ?? null} />
    </>
  );
}

export async function CheckInsBody({
  athleteId,
  base,
  viewerRole,
  saved,
  canCheckIn = viewerRole === "athlete",
}: BodyProps & { viewerRole: Role; saved?: string | string[]; /** Players check in for themselves; a consultant does it for players they manage. */ canCheckIn?: boolean }) {
  const { plan, today } = await loadPlan(athleteId);
  const block = plan.currentBlock;
  return (
    <>
      <SavedNotice saved={saved} />
      {block ? (
        <Card className="mb-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <NotebookPen className="size-5 shrink-0 text-practice" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {block.name} · week {block.progress.currentWeek} of {block.progress.totalWeeks}
            </p>
            <div className="mt-0.5">
              <CheckInStatusLine block={block} today={today} />
            </div>
          </div>
          {canCheckIn ? (
            <ButtonLink href={`${base}/check-ins/new`} variant={block.checkInStatus.kind === "open" ? "primary" : "secondary"}>
              {block.checkInStatus.kind === "open" ? `Check in for week ${block.checkInStatus.week}` : "Open check-in"}
            </ButtonLink>
          ) : null}
        </Card>
      ) : null}
      <CheckInHistory blocks={plan.blocks} viewerRole={viewerRole} />
    </>
  );
}

/**
 * The weekly check-in form for the current block (or the one that just finished).
 * Players fill in their own; a consultant fills it in for a player they manage.
 */
export async function NewCheckInBody({
  athleteId,
  requestedWeek,
  base = "/athlete",
  forConsultant = false,
}: {
  athleteId: string;
  requestedWeek?: string | string[];
  /** The player's dashboard in the viewer's area. */
  base?: string;
  forConsultant?: boolean;
}) {
  const { plan, today } = await loadPlan(athleteId);
  // Allow catching up on the last week for 7 days after a block finishes.
  const block = plan.currentBlock ?? [...plan.blocks].reverse().find((b) => b.progress.phase === "past" && b.endDate >= addDays(today, -7)) ?? null;

  if (!block) {
    return (
      <>
        <EditHeader base={`${base}/check-ins`} backLabel="Back to check-ins" title="Weekly check-in" />
        <Card>
          <EmptyState icon={NotebookPen} title="No training block running" action={<ButtonLink href={`${base}/blocks/new`}>Set up a block</ButtonLink>}>
            {plan.nextBlock
              ? `Check-ins start when ${plan.nextBlock.name} does (${formatDate(plan.nextBlock.startDate, { weekday: "short", day: "numeric", month: "short" })}).`
              : "Check-ins happen during a training block."}
          </EmptyState>
        </Card>
      </>
    );
  }

  const started = v3StartedWeeks(block, today);
  const doneWeeks = new Set(block.checkIns.map((c) => c.weekNumber));
  const weeks = Array.from({ length: started }, (_, i) => {
    const week = i + 1;
    const range = v3WeekRange(block, week);
    return { week, label: `${formatDate(range.from)} – ${formatDate(range.to)}`, done: doneWeeks.has(week) };
  });
  const asked = Number(typeof requestedWeek === "string" ? requestedWeek : NaN);
  const status = block.checkInStatus;
  const defaultWeek = Number.isInteger(asked) && asked >= 1 && asked <= started ? asked : status.kind === "open" ? status.week : started;

  return (
    <>
      <EditHeader
        base={`${base}/check-ins`}
        backLabel="Back to check-ins"
        title={forConsultant ? `Weekly check-in for ${plan.athlete.name}` : "Weekly check-in"}
        description="Once a week: is each focus area trending up, staying the same, or trending down?"
      />
      <V3CheckInForm
        athleteId={forConsultant ? athleteId : undefined}
        cancelHref={`${base}/check-ins`}
        blockId={block.id}
        blockName={block.name}
        weeks={weeks}
        defaultWeek={defaultWeek}
        categories={block.categories.map((c) => ({ id: c.id, name: c.name, detail: c.detail }))}
        existing={block.checkIns.map((c) => ({ weekNumber: c.weekNumber, notes: c.notes, trends: c.trends }))}
      />
    </>
  );
}
