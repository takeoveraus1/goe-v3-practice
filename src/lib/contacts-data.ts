import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { playerFiles } from "@/db/schema";

export interface ContactFileView {
  id: string;
  name: string;
  size: number;
  createdAt: number;
  /** True when someone other than the player uploaded it (their consultant). */
  byConsultant: boolean;
}

/** A player's uploaded contact lists, newest first – without the file contents. */
export async function listContactFiles(athleteId: string): Promise<ContactFileView[]> {
  const rows = await db
    .select({ id: playerFiles.id, name: playerFiles.name, size: playerFiles.size, createdAt: playerFiles.createdAt, uploadedBy: playerFiles.uploadedBy })
    .from(playerFiles)
    .where(and(eq(playerFiles.athleteId, athleteId), eq(playerFiles.kind, "contacts")))
    .orderBy(desc(playerFiles.createdAt));
  return rows.map(({ uploadedBy, ...r }) => ({ ...r, byConsultant: uploadedBy !== null && uploadedBy !== athleteId }));
}
