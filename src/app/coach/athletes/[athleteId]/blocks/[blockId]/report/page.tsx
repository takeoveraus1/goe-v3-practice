import type { Metadata } from "next";
import { ReportBody } from "@/components/report/report-body";
import { requireCoachOfAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "End-of-block report" };

export default async function CoachReportPage({ params }: PageProps<"/coach/athletes/[athleteId]/blocks/[blockId]/report">) {
  const { athleteId, blockId } = await params;
  await requireCoachOfAthlete(athleteId);
  return <ReportBody blockId={blockId} athleteId={athleteId} base={`/coach/athletes/${athleteId}`} />;
}
