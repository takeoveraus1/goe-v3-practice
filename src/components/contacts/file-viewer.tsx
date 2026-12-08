import { and, count, eq } from "drizzle-orm";
import { ChevronLeft, Download, Info, ListPlus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { removeImportedContacts } from "@/app/actions/contacts";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SavedNotice } from "@/components/v3/saved-notice";
import { fileLabel, formatBytes, type DocBlock } from "@/config/files";
import { db } from "@/db";
import { playerContacts } from "@/db/schema";
import { contactCount, importableSheets } from "@/lib/contacts";
import type { ContactFileDetail } from "@/lib/contacts-data";
import { formatDate, isoDateOf } from "@/lib/dates";
import { viewerTimeZone } from "@/lib/today";
import { ConfirmButton } from "./confirm-button";
import { ContactsTable } from "./contacts-table";
import { CellText, LinkedText } from "./linked-text";
import { PdfView } from "./pdf-view";

/** A Word document's text: headings, paragraphs, lists and tables. */
function DocView({ blocks }: { blocks: DocBlock[] }) {
  if (!blocks.length) return <p className="text-sm text-ink-3">This document is empty.</p>;
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.type === "item") {
      const items: string[] = [];
      while (i < blocks.length && blocks[i].type === "item") items.push((blocks[i++] as { text: string }).text);
      i--;
      out.push(
        <ul key={i} className="list-disc space-y-1 pl-5 text-sm text-ink">
          {items.map((t, k) => (
            <li key={k}>
              <LinkedText text={t} />
            </li>
          ))}
        </ul>,
      );
    } else if (block.type === "heading") {
      out.push(
        <h2 key={i} className="pt-2 text-base font-semibold text-ink">
          {block.text}
        </h2>,
      );
    } else if (block.type === "paragraph") {
      out.push(
        <p key={i} className="text-sm leading-relaxed text-ink">
          <LinkedText text={block.text} />
        </p>,
      );
    } else if (block.type === "table") {
      const [head = [], ...body] = block.rows;
      out.push(
        <div key={i} className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-surface-2">
              <tr>
                {head.map((h, k) => (
                  <th key={k} scope="col" className="border-b border-line px-3 py-2 font-semibold text-ink-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, r) => (
                <tr key={r} className="border-b border-line last:border-0">
                  {row.map((cell, c) => (
                    <td key={c} className="px-3 py-2 align-top text-ink">
                      <CellText value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    }
  }
  return <div className="space-y-3">{out}</div>;
}

/**
 * One uploaded file, shown on the platform: spreadsheets as a searchable list,
 * Word documents as text, PDFs page by page, photos as they are.
 */
export async function ContactFileViewer({
  file,
  backHref,
  forConsultant,
  playerName,
  saved,
  children,
}: {
  file: ContactFileDetail;
  backHref: string;
  forConsultant: boolean;
  playerName: string;
  saved?: string | string[];
  /** Shown above the file – adding its rows to the contacts list. */
  children?: ReactNode;
}) {
  const timeZone = await viewerTimeZone();
  const src = `/api/files/${file.id}`;
  const p = file.preview;
  const added = formatDate(isoDateOf(file.createdAt, timeZone), { day: "numeric", month: "short", year: "numeric" });
  const by = file.byConsultant ? (forConsultant ? " by you" : " by your consultant") : forConsultant ? ` by ${playerName.split(" ")[0]}` : "";

  return (
    <div>
      <Link href={backHref} className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        Uploaded files
      </Link>
      <SavedNotice saved={saved} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold tracking-tight">{file.name}</h1>
          <p className="mt-0.5 text-sm text-ink-3">
            {fileLabel(file.name)} · {formatBytes(file.size)} · added {added}
            {by}
          </p>
        </div>
        <a href={src} download className={buttonClasses("secondary", "sm", "shrink-0 self-start")} aria-label={`Download ${file.name}`}>
          <Download className="size-4" aria-hidden />
          Download
        </a>
      </div>

      {children}

      <Card className="p-4 sm:p-5">
        {p.kind === "table" ? <ContactsTable sheets={p.sheets} /> : null}
        {p.kind === "doc" ? <DocView blocks={p.blocks} /> : null}
        {p.kind === "text" ? (
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-ink">
            <LinkedText text={p.text} />
          </pre>
        ) : null}
        {p.kind === "pdf" ? <PdfView src={src} name={file.name} /> : null}
        {p.kind === "image" ? (
          // A plain <img>: the photo comes from our own download route, which only the player and their consultant can open.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={file.name} className="mx-auto h-auto max-h-[80vh] w-auto max-w-full rounded-lg border border-line" />
        ) : null}
        {p.kind === "none" ? <p className="text-sm text-ink-3">{p.reason}</p> : null}
      </Card>
    </div>
  );
}

/**
 * Above an uploaded file: add its rows to the contacts list (or take them out
 * again), or – for a PDF or photo – how to get those people into the list.
 */
export async function FileImportBar({ file, base, canEdit, forConsultant }: { file: ContactFileDetail; base: string; canEdit: boolean; forConsultant: boolean }) {
  const importable = importableSheets(file.preview).length > 0;
  const [{ n }] = await db
    .select({ n: count() })
    .from(playerContacts)
    .where(and(eq(playerContacts.athleteId, file.athleteId), eq(playerContacts.sourceFileId, file.id)));
  const inList = n ? `${contactCount(n)} in the list came from this file.` : null;

  if (!canEdit) {
    return inList ? <p className="mb-4 text-sm text-ink-3">{inList}</p> : null;
  }
  if (!importable) {
    return (
      <Card className="mb-4 flex items-start gap-3 p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
        <p className="text-sm text-ink-2">
          Contacts can&apos;t be read out of this file automatically. Add the people in it with{" "}
          <Link href={`${base}/new`} className="font-medium text-practice hover:underline">
            Add a contact
          </Link>
          , or upload the list as an Excel or CSV file.
        </p>
      </Card>
    );
  }
  return (
    <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-2">{inList ?? `Add the people in this file to ${forConsultant ? "their" : "your"} contacts list – one entry each, ready to edit.`}</p>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <ButtonLink href={`${base}/files/${file.id}/import`} size="sm">
          <ListPlus className="size-4" aria-hidden />
          {inList ? "Add more from it" : forConsultant ? "Add to their contacts" : "Add to my contacts"}
        </ButtonLink>
        {n ? (
          <ConfirmButton
            action={removeImportedContacts}
            fields={{ fileId: file.id }}
            label="Take them out"
            ariaLabel={`Take the ${contactCount(n)} from this file out of the list`}
            question={`Take ${n === 1 ? "it" : `all ${n}`} out of the list, including any changes made since?`}
            yesLabel="Yes, take them out"
            pendingLabel="Removing…"
          />
        ) : null}
      </div>
    </Card>
  );
}
