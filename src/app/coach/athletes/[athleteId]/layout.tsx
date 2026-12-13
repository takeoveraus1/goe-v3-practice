import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlayerPhoto } from "@/components/photo/player-photo";
import { Badge } from "@/components/ui/badge";
import { ChangePlanForm } from "@/components/tiers/change-plan-form";
import { V3CoachTabs } from "@/components/v3/coach-tabs";
import { hasFeature } from "@/config/tiers";
import { v3ArchetypeName, v3ContextName } from "@/config/v3";
import { requireCoachOfAthlete } from "@/lib/auth/dal";
import { addDays } from "@/lib/dates";
import { today } from "@/lib/today";
import { getPhotoUrl } from "@/lib/photo-data";
import { getV3Plan } from "@/lib/v3/data";

export default async function V3CoachAthleteLayout({ children, params }: LayoutProps<"/coach/athletes/[athleteId]">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const day = await today();
  const [plan, photo] = await Promise.all([getV3Plan(athleteId, day), getPhotoUrl(athleteId)]);
  if (!plan) notFound();
  const since = addDays(day, -14);
  const primary = v3ArchetypeName(plan.profile?.primaryArchetype);
  // Check-ins the consultant wrote themselves (for a player they manage) don't count as waiting for feedback.
  const unread = profile.managed ? 0 : plan.blocks.reduce((n, b) => n + b.checkIns.filter((c) => !c.coachFeedback && c.date >= since).length, 0);

  return (
    <>
      <Link href="/coach" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        All athletes
      </Link>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <PlayerPhoto name={plan.athlete.name} src={photo} className="size-12 text-base" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{plan.athlete.name}</h1>
          <p className="text-sm text-ink-3">{profile.managed ? "Managed by you · no login, no reminders" : plan.athlete.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {primary ? <Badge tone="accent">{primary}</Badge> : null}
          {plan.profile?.contexts.map((c) => (
            <Badge key={c}>{v3ContextName(c)}</Badge>
          ))}
        </div>
      </div>
      <div className="mb-5 rounded-xl border border-line bg-surface px-4 py-3">
        {profile.managed ? (
          <>
            <p className="text-sm">
              <span className="text-ink-3">Plan</span> <span className="font-medium">Full access</span>
              <span className="text-ink-3"> · everything on the platform</span>
            </p>
            <p className="mt-2 text-xs text-ink-3">
              You added this player, so you fill in everything for them – their schedule, session logs and weekly check-ins included.
            </p>
          </>
        ) : (
          <ChangePlanForm athleteId={athleteId} tier={profile.tier} />
        )}
        {!profile.managed && !hasFeature(profile.tier, "check_ins") ? (
          <p className="mt-2 text-xs text-ink-3">
            On the free profile the player can&apos;t use action steps, the schedule, reminders, check-ins or reports. You can still see and set up their plan.
          </p>
        ) : null}
      </div>
      <V3CoachTabs athleteId={athleteId} unread={unread} />
      {children}
    </>
  );
}
