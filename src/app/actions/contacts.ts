"use server";

/**
 * A player's contacts list (Self-directed and GOE Directed): the coaches, scouts,
 * recruiters and trainers they deal with, one entry each – added by hand or
 * brought in from a spreadsheet they upload, then edited and added to here.
 *
 * The player changes their own list. A consultant changes the list of players
 * they manage, and can see (and download) any of their players' lists.
 */
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MAX_FILES_PER_PLAYER, cleanFileName, fileTypeFor, uploadProblem } from "@/config/files";
import { db } from "@/db";
import { playerContacts, playerFiles } from "@/db/schema";
import { authorizeAthleteAccess, getCurrentUser, type SessionUser } from "@/lib/auth/dal";
import {
  MAX_CONTACTS,
  contactKeys,
  importableSheets,
  isImportTarget,
  parseContactForm,
  planImport,
  type ImportTarget,
} from "@/lib/contacts";
import { readSheetsForImport } from "@/lib/contacts-data";
import type { FormState } from "@/lib/form-state";
import { makePreview } from "@/lib/file-preview";
import { isManagedPlayer } from "@/lib/managed-player";
import { featureBlocked } from "@/lib/tiers";
import { today } from "@/lib/today";

const NOT_ALLOWED: FormState = { error: "You can't change this player's contacts." };
const fileError = (message: string): FormState => ({ error: message, fieldErrors: { file: message } });

/** The player themselves, or their consultant for a player they manage. */
async function canChange(user: SessionUser, athleteId: string): Promise<boolean> {
  if (user.role === "athlete") return user.id === athleteId;
  return Boolean((await authorizeAthleteAccess(athleteId)) && (await isManagedPlayer(athleteId)));
}

/** Where the contacts list lives for whoever is signed in. */
function contactsHome(user: SessionUser, athleteId: string): string {
  return user.role === "coach" ? `/coach/athletes/${athleteId}/contacts` : "/athlete/contacts";
}

async function signedIn(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// ── Files ───────────────────────────────────────────────────────────────────

export async function uploadContactsFile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await signedIn();
  const athleteId = user.role === "athlete" ? user.id : String(formData.get("athleteId") ?? "");
  if (!(await canChange(user, athleteId))) return NOT_ALLOWED;
  const blocked = await featureBlocked(user, athleteId, "contacts");
  if (blocked) return { error: blocked };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fileError("Choose a file to upload.");
  const problem = uploadProblem(file.name, file.size);
  const type = fileTypeFor(file.name);
  if (problem || !type) return fileError(problem ?? "That kind of file can't be uploaded.");

  const [{ n }] = await db.select({ n: count() }).from(playerFiles).where(and(eq(playerFiles.athleteId, athleteId), eq(playerFiles.kind, "contacts")));
  if (n >= MAX_FILES_PER_PLAYER) return fileError(`You can keep up to ${MAX_FILES_PER_PLAYER} files. Delete an old one first.`);

  const name = cleanFileName(file.name);
  const data = Buffer.from(await file.arrayBuffer());
  // Read it now: it's shown on screen, and its rows can become contacts.
  const preview = await makePreview(name, data);
  const [saved] = await db
    .insert(playerFiles)
    .values({ athleteId, kind: "contacts", name, contentType: type.type, size: file.size, data, preview, uploadedBy: user.id })
    .returning({ id: playerFiles.id });
  revalidatePath("/", "layout");
  const fileHome = `${contactsHome(user, athleteId)}/files/${saved.id}`;
  // A spreadsheet (or a Word table) goes straight to adding its rows to the list. Anything else is just shown.
  redirect(importableSheets(preview).length ? `${fileHome}/import?saved=file-ready` : `${fileHome}?saved=file-uploaded-only`);
}

/** Deleting is always allowed for your own files, even after moving to a plan without contacts. Contacts from it stay. */
export async function deleteContactsFile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await signedIn();
  const fileId = String(formData.get("fileId") ?? "");
  const file = await db.query.playerFiles.findFirst({ columns: { athleteId: true, name: true }, where: eq(playerFiles.id, fileId) });
  if (!file || !(await canChange(user, file.athleteId))) return { error: "That file isn't there any more." };
  await db.transaction(async (tx) => {
    await tx.update(playerContacts).set({ sourceFileId: null }).where(eq(playerContacts.sourceFileId, fileId));
    await tx.delete(playerFiles).where(eq(playerFiles.id, fileId));
  });
  revalidatePath("/", "layout");
  return { success: `Deleted ${file.name}.` };
}

// ── Contacts, one at a time ─────────────────────────────────────────────────

/** Adds a contact, or saves changes to one (when `contactId` is sent). */
export async function saveContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await signedIn();
  const contactId = String(formData.get("contactId") ?? "");
  let athleteId = user.role === "athlete" ? user.id : String(formData.get("athleteId") ?? "");
  if (contactId) {
    const existing = await db.query.playerContacts.findFirst({ columns: { athleteId: true }, where: eq(playerContacts.id, contactId) });
    if (!existing) return { error: "That contact isn't there any more." };
    athleteId = existing.athleteId;
  }
  if (!(await canChange(user, athleteId))) return NOT_ALLOWED;
  const blocked = await featureBlocked(user, athleteId, "contacts");
  if (blocked) return { error: blocked };

  const result = parseContactForm(formData, await today());
  if (!result.ok) return { error: "Please fix the highlighted fields.", fieldErrors: result.fieldErrors };
  const values = result.values;

  const others = await db
    .select({ id: playerContacts.id, name: playerContacts.name, email: playerContacts.email, organization: playerContacts.organization })
    .from(playerContacts)
    .where(eq(playerContacts.athleteId, athleteId));
  if (values.email) {
    const same = others.find((o) => o.id !== contactId && o.email?.toLowerCase() === values.email!.toLowerCase());
    if (same) {
      const message = `${same.name} already has this email in the list.`;
      return { error: message, fieldErrors: { email: message } };
    }
  }

  const home = contactsHome(user, athleteId);
  if (contactId) {
    await db
      .update(playerContacts)
      .set({ ...values, updatedAt: Date.now(), updatedBy: user.id })
      .where(eq(playerContacts.id, contactId));
    revalidatePath("/", "layout");
    redirect(`${home}?saved=contact-saved`);
  }
  if (others.length >= MAX_CONTACTS) return { error: `The list is full – it holds up to ${MAX_CONTACTS} contacts. Delete some you don't need first.` };
  await db.insert(playerContacts).values({ athleteId, ...values, createdBy: user.id });
  revalidatePath("/", "layout");
  redirect(`${home}?saved=contact-added`);
}

/** Deleting is always allowed for your own list, even after moving to a plan without contacts. */
export async function deleteContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await signedIn();
  const contactId = String(formData.get("contactId") ?? "");
  const contact = await db.query.playerContacts.findFirst({ columns: { athleteId: true }, where: eq(playerContacts.id, contactId) });
  if (!contact) return { error: "That contact isn't there any more." };
  if (!(await canChange(user, contact.athleteId))) return NOT_ALLOWED;
  await db.delete(playerContacts).where(eq(playerContacts.id, contactId));
  revalidatePath("/", "layout");
  redirect(`${contactsHome(user, contact.athleteId)}?saved=contact-deleted`);
}

// ── Bringing in a file ──────────────────────────────────────────────────────

const INSERT_CHUNK = 100;

/** Adds the rows of one sheet of an uploaded file to the list, with each column going where the person chose. */
export async function importContacts(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await signedIn();
  const fileId = String(formData.get("fileId") ?? "");
  const file = await db.query.playerFiles.findFirst({ columns: { athleteId: true }, where: eq(playerFiles.id, fileId) });
  if (!file) return { error: "That file isn't there any more." };
  const athleteId = file.athleteId;
  if (!(await canChange(user, athleteId))) return NOT_ALLOWED;
  const blocked = await featureBlocked(user, athleteId, "contacts");
  if (blocked) return { error: blocked };

  const sheets = await readSheetsForImport(fileId);
  const sheet = sheets[Number(formData.get("sheet") ?? 0)];
  if (!sheet) return { error: "Choose which sheet to add." };
  const mapping: ImportTarget[] = [];
  for (let i = 0; i < sheet.headers.length; i++) {
    const target = formData.get(`map-${i}`);
    if (!isImportTarget(target)) return { error: "Choose where each column goes." };
    mapping.push(target);
  }
  if (!mapping.some((t) => t === "name" || t === "firstName" || t === "lastName")) {
    return { error: "Choose which column has the names (set one to “Name”, or “First name” and “Last name”)." };
  }

  const existing = await db
    .select({ name: playerContacts.name, email: playerContacts.email, organization: playerContacts.organization })
    .from(playerContacts)
    .where(eq(playerContacts.athleteId, athleteId));
  const plan = planImport(sheet, mapping, existing.flatMap(contactKeys), MAX_CONTACTS - existing.length);
  if (!plan.contacts.length) {
    if (plan.overLimit) return { error: `The list is full – it holds up to ${MAX_CONTACTS} contacts. Delete some you don't need first.` };
    if (plan.duplicates) return { error: "Everyone in this sheet is already in the list – there's nothing new to add." };
    return { error: "We couldn't find anyone in this sheet. Check the Name column is set to the column with names in it." };
  }

  const rows = plan.contacts.map((c) => ({ ...c, athleteId, sourceFileId: fileId, createdBy: user.id }));
  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i += INSERT_CHUNK) await tx.insert(playerContacts).values(rows.slice(i, i + INSERT_CHUNK));
  });
  revalidatePath("/", "layout");
  const result = new URLSearchParams({ imported: String(plan.contacts.length) });
  if (plan.duplicates) result.set("duplicates", String(plan.duplicates));
  if (plan.empty) result.set("empty", String(plan.empty));
  if (plan.overLimit) result.set("full", String(plan.overLimit));
  redirect(`${contactsHome(user, athleteId)}?${result}`);
}

/** Takes out every contact that came from a file – a way back from an import that went wrong. */
export async function removeImportedContacts(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await signedIn();
  const fileId = String(formData.get("fileId") ?? "");
  const file = await db.query.playerFiles.findFirst({ columns: { athleteId: true }, where: eq(playerFiles.id, fileId) });
  if (!file) return { error: "That file isn't there any more." };
  if (!(await canChange(user, file.athleteId))) return NOT_ALLOWED;
  await db.delete(playerContacts).where(and(eq(playerContacts.athleteId, file.athleteId), eq(playerContacts.sourceFileId, fileId)));
  revalidatePath("/", "layout");
  redirect(`${contactsHome(user, file.athleteId)}/files/${fileId}?saved=contacts-removed`);
}
