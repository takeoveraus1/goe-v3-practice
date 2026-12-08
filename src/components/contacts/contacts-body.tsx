import { Download, Eye, FileText, Lock } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { fileLabel, formatBytes } from "@/config/files";
import { contactCount } from "@/lib/contacts";
import { contactsPerFile, listContactFiles } from "@/lib/contacts-data";
import { formatDate, isoDateOf } from "@/lib/dates";
import { viewerTimeZone } from "@/lib/today";
import { DeleteFileButton } from "./delete-file-button";
import { UploadContactsForm } from "./upload-form";

const TEMPLATE_HREF = "/templates/goe-contacts-template.csv";

/**
 * Uploading a contacts file (whose rows then go into the list), and the files
 * uploaded so far: view, download, delete. On the player's and the consultant's
 * "Import from a file" page.
 */
export async function ContactsBody({
  athleteId,
  forConsultant,
  canUpload,
  canDelete,
  locked = false,
  playerName,
  base,
}: {
  athleteId: string;
  /** Where the contacts list lives: each file opens at `${base}/files/${fileId}`. */
  base: string;
  forConsultant: boolean;
  /** The player (on a plan with contacts), or the consultant for a player they manage. */
  canUpload: boolean;
  canDelete: boolean;
  /** A player whose plan doesn't include contacts (they can still get at files they uploaded before). */
  locked?: boolean;
  playerName: string;
}) {
  const [files, fromFile, timeZone] = await Promise.all([listContactFiles(athleteId), contactsPerFile(athleteId), viewerTimeZone()]);
  const first = playerName.split(" ")[0];
  const viewBase = `${base}/files`;
  return (
    <div className="space-y-4">
      {canUpload ? (
        <Card>
          <CardHeader
            title="Upload a file"
            description={
              <>
                <p>
                  A spreadsheet of coaches, scouts, recruiters and trainers – Excel or CSV works best, and tables in a Word document work too. Each row becomes one
                  entry in {forConsultant ? "their" : "your"} contacts list, ready to edit and add to.
                </p>
                <p className="mt-1">PDFs and photos can be kept here to look at, but contacts can&apos;t be read out of them – add those people with “Add a contact”.</p>
              </>
            }
          />
          <CardBody className="pt-1">
            <UploadContactsForm athleteId={forConsultant ? athleteId : undefined} />
            <p className="mt-3 text-sm text-ink-3">
              Starting from scratch?{" "}
              <a href={TEMPLATE_HREF} download className="font-medium text-practice hover:underline">
                Download our template
              </a>{" "}
              – a spreadsheet with the columns to fill in. It opens in Excel, Numbers or Google Sheets.
            </p>
          </CardBody>
        </Card>
      ) : null}

      {locked ? (
        <Card className="flex items-start gap-3 p-5">
          <Lock className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
          <p className="text-sm text-ink-2">
            Your plan doesn&apos;t include the contacts list any more, so you can&apos;t upload new files. You can still look at, download or delete the ones below.{" "}
            <Link href="/athlete/plan" className="font-medium text-practice hover:underline">
              See plans
            </Link>
          </p>
        </Card>
      ) : null}

      <Card>
        <CardHeader title={files.length ? `Uploaded files (${files.length})` : "Uploaded files"} />
        <CardBody className="pt-1">
          {files.length === 0 ? (
            <p className="text-sm text-ink-3">
              {forConsultant ? `${first} hasn't uploaded a contacts list yet.` : "Nothing uploaded yet."}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {files.map((file) => (
                <li key={file.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <FileText className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden />
                    <div className="min-w-0">
                      <Link href={`${viewBase}/${file.id}`} className="break-words text-sm font-medium text-ink hover:text-practice hover:underline">
                        {file.name}
                      </Link>
                      <p className="text-xs text-ink-3">
                        {fileLabel(file.name)} · {formatBytes(file.size)} · added{" "}
                        {formatDate(isoDateOf(file.createdAt, timeZone), { day: "numeric", month: "short", year: "numeric" })}
                        {file.byConsultant ? (forConsultant ? " by you" : " by your consultant") : forConsultant ? ` by ${first}` : ""}
                        {fromFile.get(file.id) ? ` · ${contactCount(fromFile.get(file.id)!)} in the list` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 pl-8 sm:pl-0">
                    <Link href={`${viewBase}/${file.id}`} className={buttonClasses("primary", "sm")} aria-label={`View ${file.name}`}>
                      <Eye className="size-4" aria-hidden />
                      View
                    </Link>
                    <a href={`/api/files/${file.id}`} download className={buttonClasses("secondary", "sm")} aria-label={`Download ${file.name}`}>
                      <Download className="size-4" aria-hidden />
                      Download
                    </a>
                    {canDelete ? <DeleteFileButton fileId={file.id} name={file.name} keepsContacts={Boolean(fromFile.get(file.id))} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
