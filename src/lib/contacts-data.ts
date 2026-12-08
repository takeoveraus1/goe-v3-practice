import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { PREVIEW_VERSION, type FilePreview } from "@/config/files";
import { db } from "@/db";
import { playerFiles } from "@/db/schema";
import { makePreview } from "./file-preview";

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

export interface ContactFileDetail extends ContactFileView {
  athleteId: string;
  preview: FilePreview;
}

/**
 * One file and how it's shown on screen. Files uploaded before previews existed
 * get theirs worked out the first time they're opened.
 */
export async function getContactFile(fileId: string): Promise<ContactFileDetail | null> {
  const row = await db.query.playerFiles.findFirst({
    columns: { id: true, athleteId: true, name: true, size: true, createdAt: true, uploadedBy: true, preview: true },
    where: eq(playerFiles.id, fileId),
  });
  if (!row) return null;
  let preview = row.preview;
  if (!preview || preview.v !== PREVIEW_VERSION) {
    const withData = await db.query.playerFiles.findFirst({ columns: { data: true }, where: eq(playerFiles.id, fileId) });
    preview = await makePreview(row.name, Buffer.from(withData?.data ?? []));
    await db.update(playerFiles).set({ preview }).where(eq(playerFiles.id, fileId));
  }
  const { uploadedBy, ...rest } = row;
  return { ...rest, preview, byConsultant: uploadedBy !== null && uploadedBy !== row.athleteId };
}
