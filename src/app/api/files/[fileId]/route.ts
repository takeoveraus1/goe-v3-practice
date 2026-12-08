import { eq } from "drizzle-orm";
import { db } from "@/db";
import { playerFiles } from "@/db/schema";
import { authorizeAthleteAccess } from "@/lib/auth/dal";

/**
 * Downloads a file a player uploaded. Only the player and their consultant can
 * get it; anyone else gets a 404. Always sent as a download (never opened in the
 * page), with the type decided when it was uploaded.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/files/[fileId]">) {
  const { fileId } = await params;
  const file = await db.query.playerFiles.findFirst({ where: eq(playerFiles.id, fileId) });
  if (!file || !(await authorizeAthleteAccess(file.athleteId))) return new Response("Not found", { status: 404 });

  const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Length": String(file.data.byteLength),
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
