import "server-only";
import { and, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { cache } from "react";
import { IMPORT_LIMITS, PREVIEW_VERSION, type FilePreview, type PreviewSheet } from "@/config/files";
import { db } from "@/db";
import { playerContacts, playerFiles } from "@/db/schema";
import { importableSheets, type ContactValues } from "./contacts";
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


/**
 * The tables in a file that its contacts come from, read again from the file
 * itself – so nothing is cut short the way it is for showing on screen.
 */
export async function readSheetsForImport(fileId: string): Promise<PreviewSheet[]> {
  const row = await db.query.playerFiles.findFirst({ columns: { name: true, data: true }, where: eq(playerFiles.id, fileId) });
  if (!row) return [];
  return importableSheets(await makePreview(row.name, Buffer.from(row.data), IMPORT_LIMITS));
}

// ── The contacts themselves ─────────────────────────────────────────────────

export type ContactItem = ContactValues & {
  id: string;
  athleteId: string;
  sourceFileId: string | null;
  createdAt: number;
  updatedAt: number | null;
};

const contactColumns = {
  id: playerContacts.id,
  athleteId: playerContacts.athleteId,
  name: playerContacts.name,
  role: playerContacts.role,
  organization: playerContacts.organization,
  level: playerContacts.level,
  email: playerContacts.email,
  phone: playerContacts.phone,
  social: playerContacts.social,
  howMet: playerContacts.howMet,
  lastContact: playerContacts.lastContact,
  nextStep: playerContacts.nextStep,
  notes: playerContacts.notes,
  sourceFileId: playerContacts.sourceFileId,
  createdAt: playerContacts.createdAt,
  updatedAt: playerContacts.updatedAt,
};

/** Everyone on a player's contacts list, A–Z. */
export async function listContacts(athleteId: string): Promise<ContactItem[]> {
  return db
    .select(contactColumns)
    .from(playerContacts)
    .where(eq(playerContacts.athleteId, athleteId))
    .orderBy(sql`${playerContacts.name} collate nocase`);
}

export async function getContact(contactId: string): Promise<ContactItem | null> {
  const [row] = await db.select(contactColumns).from(playerContacts).where(eq(playerContacts.id, contactId)).limit(1);
  return row ?? null;
}

/** How many contacts came from each of a player's files. */
export async function contactsPerFile(athleteId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ fileId: playerContacts.sourceFileId, n: count() })
    .from(playerContacts)
    .where(and(eq(playerContacts.athleteId, athleteId), isNotNull(playerContacts.sourceFileId)))
    .groupBy(playerContacts.sourceFileId);
  return new Map(rows.map((r) => [r.fileId as string, r.n]));
}

/**
 * Whether the player sees the Contact Register (its page, and its place in
 * the menu): on a plan that includes it, or with a list or files kept from before.
 */
export const showsContactRegister = cache(async (athleteId: string, included: boolean): Promise<boolean> => {
  if (included) return true;
  const [contact, file] = await Promise.all([
    db.select({ id: playerContacts.id }).from(playerContacts).where(eq(playerContacts.athleteId, athleteId)).limit(1),
    db.select({ id: playerFiles.id }).from(playerFiles).where(eq(playerFiles.athleteId, athleteId)).limit(1),
  ]);
  return contact.length > 0 || file.length > 0;
});
