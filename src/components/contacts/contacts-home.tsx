import { BookUser, CircleCheck, Download, FileUp, FolderOpen, Lock, Plus } from "lucide-react";
import Link from "next/link";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SavedNotice } from "@/components/v3/saved-notice";
import { MAX_CONTACTS, contactCount } from "@/lib/contacts";
import { listContactFiles, listContacts } from "@/lib/contacts-data";
import { ContactList } from "./contact-list";

type Params = Record<string, string | string[] | undefined>;
const num = (v: string | string[] | undefined) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : 0);

/** What happened when a file's rows were added: how many went in, and why any were left out. */
function ImportedNotice({ params }: { params: Params }) {
  const imported = num(params.imported);
  if (!imported) return null;
  const duplicates = num(params.duplicates);
  const empty = num(params.empty);
  const full = num(params.full);
  const notes = [
    duplicates ? `${contactCount(duplicates)} ${duplicates === 1 ? "was" : "were"} already in the list, so we left ${duplicates === 1 ? "it" : "them"} out.` : null,
    empty ? `${empty === 1 ? "1 row" : `${empty} rows`} had no name, team, email or phone, so we left ${empty === 1 ? "it" : "them"} out.` : null,
    full ? `${contactCount(full)} didn't fit – the list holds up to ${MAX_CONTACTS.toLocaleString("en-AU")}.` : null,
  ].filter(Boolean);
  return (
    <div role="status" className="mb-4 flex items-start gap-2 rounded-xl bg-good-soft px-4 py-2.5 text-sm text-good">
      <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p className="font-medium">Added {contactCount(imported)} to the list. You can now edit them, or add more.</p>
        {notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </div>
    </div>
  );
}

/**
 * A player's contacts list: everyone on it, plus adding, importing and
 * downloading. On the player's Contacts page and the consultant's Contacts tab.
 */
export async function ContactsHome({
  athleteId,
  base,
  canEdit,
  locked = false,
  forConsultant,
  playerName,
  params,
  embedded = false,
}: {
  athleteId: string;
  /** Where the list lives: contacts open at `${base}/${id}`. */
  base: string;
  /** The player (on a plan with contacts), or the consultant for a player they manage. */
  canEdit: boolean;
  /** A player whose plan doesn't include contacts any more. */
  locked?: boolean;
  forConsultant: boolean;
  playerName: string;
  params: Params;
  /** Shown inside the dashboard's Contact Register section, which is already a card. */
  embedded?: boolean;
}) {
  const [contacts, files] = await Promise.all([listContacts(athleteId), listContactFiles(athleteId)]);
  const first = playerName.split(" ")[0];
  const Box = embedded ? "div" : Card;
  return (
    <div>
      <SavedNotice saved={params.saved} />
      <ImportedNotice params={params} />

      <div className="mb-4 flex flex-wrap gap-2">
        {canEdit ? (
          <>
            <ButtonLink href={`${base}/new`}>
              <Plus className="size-4" aria-hidden />
              Add a contact
            </ButtonLink>
            <ButtonLink href={`${base}/import`} variant="secondary">
              <FileUp className="size-4" aria-hidden />
              Import from a file
            </ButtonLink>
          </>
        ) : null}
        {contacts.length ? (
          <a href={`/api/contacts/${athleteId}`} download className={buttonClasses("secondary")}>
            <Download className="size-4" aria-hidden />
            Download as Excel
          </a>
        ) : null}
      </div>

      {locked ? (
        <Box className={embedded ? "mb-4 flex items-start gap-3 rounded-xl bg-surface-2/70 p-4" : "mb-4 flex items-start gap-3 p-5"}>
          <Lock className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
          <p className="text-sm text-ink-2">
            Your plan doesn&apos;t include the contacts list any more, so you can&apos;t add to it or change it. You can still see it, download it, or delete things.{" "}
            <Link href="/athlete/plan" className="font-medium text-practice hover:underline">
              See plans
            </Link>
          </p>
        </Box>
      ) : null}

      <Box className={embedded ? undefined : "p-4 sm:p-5"}>
        {contacts.length ? (
          <ContactList contacts={contacts} base={base} />
        ) : (
          <EmptyState
            icon={BookUser}
            title={canEdit ? "Start the contacts list" : "No contacts yet"}
            action={
              canEdit ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <ButtonLink href={`${base}/import`}>
                    <FileUp className="size-4" aria-hidden />
                    Import from a file
                  </ButtonLink>
                  <ButtonLink href={`${base}/new`} variant="secondary">
                    <Plus className="size-4" aria-hidden />
                    Add a contact
                  </ButtonLink>
                </div>
              ) : undefined
            }
          >
            {canEdit
              ? `Upload a spreadsheet of coaches, scouts, recruiters and trainers – we'll turn it into ${forConsultant ? "their" : "your"} list, one entry per person, ready to edit and add to. Or add people one by one.`
              : `${first} hasn't added anyone yet.`}
          </EmptyState>
        )}
      </Box>

      {files.length ? (
        <p className="mt-4 text-sm text-ink-3">
          <Link href={`${base}/import`} className="inline-flex items-center gap-1.5 font-medium text-practice hover:underline">
            <FolderOpen className="size-4" aria-hidden />
            Uploaded files ({files.length})
          </Link>
        </p>
      ) : null}
    </div>
  );
}
