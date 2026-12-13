import { eq } from "drizzle-orm";
import { db } from "@/db";
import { playerPhotos } from "@/db/schema";
import { authorizeAthleteAccess } from "@/lib/auth/dal";
import { PHOTO_TYPE } from "@/lib/photos";

/** A player's profile photo. Only the player and their consultant can see it. */
export async function GET(_request: Request, { params }: RouteContext<"/api/photos/[athleteId]">) {
  const { athleteId } = await params;
  if (!(await authorizeAthleteAccess(athleteId))) return new Response("Not found", { status: 404 });
  const row = await db.query.playerPhotos.findFirst({ columns: { data: true }, where: eq(playerPhotos.athleteId, athleteId) });
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      // Always served as a JPEG (checked on upload), never as whatever was sent.
      "Content-Type": PHOTO_TYPE,
      "Content-Length": String(row.data.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      // Each new photo has its own address (?v=…), so this one never changes.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
