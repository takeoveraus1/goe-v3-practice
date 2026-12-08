import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SavedNotice } from "@/components/v3/saved-notice";
import { guessMapping } from "@/lib/contacts";
import { readSheetsForImport, type ContactFileDetail } from "@/lib/contacts-data";
import { ImportMapper, type SheetToImport } from "./import-mapper";

const SAMPLE_ROWS = 5;

/** Turning an uploaded file's rows into contacts – straight after uploading, or later from the file. */
export async function ImportStep({ file, base, forConsultant, saved }: { file: ContactFileDetail; base: string; forConsultant: boolean; saved?: string | string[] }) {
  const fileHome = `${base}/files/${file.id}`;
  const sheets: SheetToImport[] = (await readSheetsForImport(file.id)).map((s) => ({
    name: s.name,
    headers: s.headers,
    sample: s.rows.slice(0, SAMPLE_ROWS),
    rowCount: s.rows.length,
    totalRows: s.totalRows,
    guess: guessMapping(s),
  }));
  if (!sheets.length) redirect(fileHome);
  return (
    <div>
      <Link href={fileHome} className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        See the file
      </Link>
      <SavedNotice saved={saved} />
      <h1 className="break-words text-xl font-semibold tracking-tight sm:text-2xl">Add contacts from {file.name}</h1>
      <p className="mb-4 mt-1 text-sm text-ink-3">
        Each row becomes one contact in {forConsultant ? "their" : "your"} list. Check the columns below, then add them – you can edit anyone afterwards.
      </p>
      <ImportMapper fileId={file.id} sheets={sheets} cancelHref={fileHome} forConsultant={forConsultant} />
    </div>
  );
}
