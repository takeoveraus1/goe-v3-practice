import type { Metadata } from "next";
import { ReportBody } from "@/components/report/report-body";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "End-of-block report" };

export default async function AthleteReportPage({ params }: PageProps<"/athlete/blocks/[blockId]/report">) {
  const user = await requireAthlete();
  const { blockId } = await params;
  return <ReportBody blockId={blockId} athleteId={user.id} base="/athlete" />;
}
