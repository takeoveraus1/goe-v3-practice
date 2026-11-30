import { authorizeAthleteAccess } from "@/lib/auth/dal";
import { blockOwner, getBlockReport, reportFileName } from "@/lib/report/data";
import { renderReportPdf } from "@/lib/report/pdf";
import { localNow } from "@/lib/schedule/time";
import { viewerTimeZone } from "@/lib/today";

/** The end-of-block report as a PDF download. For the player and their coach only. */
export async function GET(_request: Request, { params }: RouteContext<"/api/reports/[blockId]">) {
  const { blockId } = await params;
  const athleteId = await blockOwner(blockId);
  // Same answer for "no such block" and "not yours", so block ids can't be probed.
  if (!athleteId || !(await authorizeAthleteAccess(athleteId))) return new Response("Not found", { status: 404 });

  const zone = await viewerTimeZone();
  const report = await getBlockReport(blockId, localNow(zone), zone);
  if (!report) return new Response("Not found", { status: 404 });

  const pdf = await renderReportPdf(report);
  const name = reportFileName(report);
  const ascii = name.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/"/g, "");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
