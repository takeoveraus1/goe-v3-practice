import { notFound } from "next/navigation";
import { blockOwner, getBlockReport } from "@/lib/report/data";
import { localNow } from "@/lib/schedule/time";
import { viewerTimeZone } from "@/lib/today";
import { BlockReportView } from "./block-report";

/** The report page for the player (/athlete/…) or their coach (/coach/athletes/[id]/…). Callers check access first. */
export async function ReportBody({ blockId, athleteId, base }: { blockId: string; athleteId: string; base: string }) {
  if ((await blockOwner(blockId)) !== athleteId) notFound();
  const zone = await viewerTimeZone();
  const report = await getBlockReport(blockId, localNow(zone), zone);
  if (!report) notFound();
  return <BlockReportView report={report} backHref={base} pdfHref={`/api/reports/${blockId}`} />;
}
