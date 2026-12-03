import type { Metadata } from "next";
import { ReportBody } from "@/components/report/report-body";
import { requireAthlete } from "@/lib/auth/dal";
import { planGate } from "@/components/tiers/not-in-plan";
import { UpgradeNudge } from "@/components/tiers/upgrade-nudge";
import { getAthleteTier } from "@/lib/tiers";
import { PhoneCall } from "lucide-react";

export const metadata: Metadata = { title: "End-of-block report" };

export default async function AthleteReportPage({ params }: PageProps<"/athlete/blocks/[blockId]/report">) {
  const user = await requireAthlete();
  const blocked = await planGate(user.id, "reports");
  if (blocked) return blocked;
  const [{ blockId }, tier] = await Promise.all([params, getAthleteTier(user.id)]);
  const note =
    tier === "self_directed" ? (
      <>
        <PhoneCall className="size-4 shrink-0" aria-hidden />
        Bring this report to your 20-minute end-of-block call with your consultant.
      </>
    ) : tier === "goe_directed" ? (
      <>
        <PhoneCall className="size-4 shrink-0" aria-hidden />
        Your consultant goes through this with you in your fortnightly calls.
      </>
    ) : null;
  return <ReportBody blockId={blockId} athleteId={user.id} base="/athlete" note={note} footer={<UpgradeNudge tier={tier} place="report" />} />;
}
