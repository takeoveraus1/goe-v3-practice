import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { blockOwner, getBlockReport } from "@/lib/report/data";
import { localNow } from "@/lib/schedule/time";
import { viewerTimeZone } from "@/lib/today";
import { BlockReportView } from "./block-report";

/** The report page for the player (/athlete/…) or their coach (/coach/athletes/[id]/…). Callers check access first. */
export async function ReportBody({
  blockId,
  athleteId,
  base,
  note,
  footer,
}: {
  blockId: string;
  athleteId: string;
  base: string;
  /** A line under the title, e.g. about the end-of-block call. */
  note?: ReactNode;
  footer?: ReactNode;
}) {
  if ((await blockOwner(blockId)) !== athleteId) notFound();
  const zone = await viewerTimeZone();
  const report = await getBlockReport(blockId, localNow(zone), zone);
  if (!report) notFound();
  return <BlockReportView report={report} backHref={base} pdfHref={`/api/reports/${blockId}`} note={note} footer={footer} />;
}
