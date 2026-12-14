import type { Metadata } from "next";
import { LinkCoachForm } from "@/components/forms/link-coach-form";
import { MobileNumberPrompt } from "@/components/schedule/bodies";
import { PageHeader } from "@/components/shell/app-shell";
import { Card } from "@/components/ui/card";
import { DashboardBody } from "@/components/v3/pages";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireAthlete } from "@/lib/auth/dal";
import { formatLongDate } from "@/lib/dates";
import { getMobileNumber } from "@/lib/schedule/data";
import { getAthleteTier } from "@/lib/tiers";
import { EndOfBlockCallCard } from "@/components/tiers/end-of-block-call";
import { UpgradeNudge } from "@/components/tiers/upgrade-nudge";
import { hasFeature } from "@/config/tiers";
import { endOfBlockCall } from "@/lib/calls";

export const metadata: Metadata = { title: "Dashboard" };

export default async function V3AthleteDashboard({ searchParams }: PageProps<"/athlete">) {
  const user = await requireAthlete();
  const [{ saved }, phone, tier] = await Promise.all([searchParams, getMobileNumber(user.id), getAthleteTier(user.id)]);
  const reminders = hasFeature(tier, "reminders");
  return (
    <DashboardBody
      athleteId={user.id}
      base="/athlete"
      viewerRole="athlete"
      saved={saved}
      footer={<UpgradeNudge tier={tier} place="dashboard" />}
      header={({ plan, today }) => {
        // Self-directed: a 20-minute call with their consultant after each block.
        const call = tier === "self_directed" ? endOfBlockCall(plan.blocks, today) : null;
        return (
        <>
          <PageHeader
            eyebrow={`${V3_VERSION_LABEL} · ${formatLongDate(today)}`}
            title={`Hey ${plan.athlete.name.split(" ")[0]}`}
            description="Your player profile and archetype. Your training, your pathway and your contacts each have their own page in the menu."
          />
          {reminders && !phone ? <MobileNumberPrompt /> : null}
          {call ? <EndOfBlockCallCard call={call} today={today} reportHref={`/athlete/blocks/${call.block.id}/report`} /> : null}
          {!plan.coach ? (
            <Card className="mb-4 border-accent/40 p-5" id="coach">
              <p className="mb-3 text-sm text-ink-2">Got a coach? Enter their invite code so they can see your plan, leave feedback on your check-ins and help with your blocks.</p>
              <LinkCoachForm hasCoach={false} />
            </Card>
          ) : null}
        </>
        );
      }}
    />
  );
}
