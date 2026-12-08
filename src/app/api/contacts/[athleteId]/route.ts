import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { authorizeAthleteAccess } from "@/lib/auth/dal";
import { listContacts } from "@/lib/contacts-data";
import { contactsWorkbook } from "@/lib/contacts-export";

/** A player's contacts list as an Excel file. Only the player and their consultant can get it. */
export async function GET(_request: Request, { params }: RouteContext<"/api/contacts/[athleteId]">) {
  const { athleteId } = await params;
  if (!(await authorizeAthleteAccess(athleteId))) return new Response("Not found", { status: 404 });
  const [contacts, player] = await Promise.all([listContacts(athleteId), db.query.users.findFirst({ columns: { name: true }, where: eq(users.id, athleteId) })]);
  const data = await contactsWorkbook(contacts);
  // Plain letters only (accents dropped), so every browser keeps the name.
  const plain = (player?.name ?? "Player").normalize("NFKD").replace(/[^A-Za-z0-9 '.-]/g, "").replace(/\s+/g, " ").trim() || "Player";
  const name = `${plain} contacts.xlsx`;
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Length": String(data.byteLength),
      "Content-Disposition": `attachment; filename="${name}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
