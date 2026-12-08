"use server";

/**
 * A player's contacts list: files they upload (a spreadsheet or document of
 * coaches, scouts and recruiters). Part of Self-directed and GOE Directed. A
 * consultant can upload and delete for the players they manage, and see and
 * download any of their players' files.
 */
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MAX_FILES_PER_PLAYER, cleanFileName, fileTypeFor, uploadProblem } from "@/config/files";
import { db } from "@/db";
import { playerFiles } from "@/db/schema";
import { authorizeAthleteAccess, getCurrentUser, type SessionUser } from "@/lib/auth/dal";
import type { FormState } from "@/lib/form-state";
import { makePreview } from "@/lib/file-preview";
import { isManagedPlayer } from "@/lib/managed-player";
import { featureBlocked } from "@/lib/tiers";

const NOT_ALLOWED: FormState = { error: "You can't change this player's contacts." };
const fileError = (message: string): FormState => ({ error: message, fieldErrors: { file: message } });

/** The player themselves, or their consultant for a player they manage. */
async function canChange(user: SessionUser, athleteId: string): Promise<boolean> {
  if (user.role === "athlete") return user.id === athleteId;
  return Boolean((await authorizeAthleteAccess(athleteId)) && (await isManagedPlayer(athleteId)));
}

export async function uploadContactsFile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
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
  // Read it now, so it can be shown on screen straight away.
  const preview = await makePreview(name, data);
  const [saved] = await db
    .insert(playerFiles)
    .values({ athleteId, kind: "contacts", name, contentType: type.type, size: file.size, data, preview, uploadedBy: user.id })
    .returning({ id: playerFiles.id });
  revalidatePath("/", "layout");
  // Straight to the file, shown on screen.
  redirect(user.role === "coach" ? `/coach/athletes/${athleteId}/contacts/${saved.id}?saved=file-uploaded` : `/athlete/contacts/${saved.id}?saved=file-uploaded`);
}

/** Deleting is always allowed for your own files, even after moving to a plan without contacts. */
export async function deleteContactsFile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const fileId = String(formData.get("fileId") ?? "");
  const file = await db.query.playerFiles.findFirst({ columns: { athleteId: true, name: true }, where: eq(playerFiles.id, fileId) });
  if (!file || !(await canChange(user, file.athleteId))) return { error: "That file isn't there any more." };
  await db.delete(playerFiles).where(eq(playerFiles.id, fileId));
  revalidatePath("/", "layout");
  return { success: `Deleted ${file.name}.` };
}
