import { Download, Eye, FileText, Lock } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ACCEPTED_SUMMARY, fileLabel, formatBytes } from "@/config/files";
import { listContactFiles } from "@/lib/contacts-data";
import { formatDate, isoDateOf } from "@/lib/dates";
import { viewerTimeZone } from "@/lib/today";
import { DeleteFileButton } from "./delete-file-button";
import { UploadContactsForm } from "./upload-form";

const TEMPLATE_HREF = "/templates/goe-contacts-template.csv";

/**
 * A player's contacts list: upload, download, delete. Used on the player's
 * Contacts page and the consultant's Contacts tab.
 */
export async function ContactsBody({
  athleteId,
  forConsultant,
  canUpload,
  canDelete,
  locked = false,
  playerName,
  viewBase,
}: {
  athleteId: string;
  /** Where each file opens on screen: `${viewBase}/${fileId}`. */
  viewBase: string;
  forConsultant: boolean;
  /** The player (on a plan with contacts), or the consultant for a player they manage. */
  canUpload: boolean;
  canDelete: boolean;
  /** A player whose plan doesn't include contacts (they can still get at files they uploaded before). */
  locked?: boolean;
  playerName: string;
}) {
  const [files, timeZone] = await Promise.all([listContactFiles(athleteId), viewerTimeZone()]);
  const first = playerName.split(" ")[0];
  return (
    <div className="space-y-4">
      {canUpload ? (
        <Card>
          <CardHeader
            title="Upload a file"
            description={
              forConsultant
                ? `Their list of coaches, scouts, recruiters and trainers – ${ACCEPTED_SUMMARY}. It shows on screen once it's uploaded.`
                : `Your list of coaches, scouts, recruiters and trainers – ${ACCEPTED_SUMMARY}. It shows on screen once it's uploaded, and you can upload a new version whenever it changes.`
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
            Your plan doesn&apos;t include the contacts list any more, so you can&apos;t upload new files. You can still download or delete the ones below.{" "}
            <Link href="/athlete/plan" className="font-medium text-practice hover:underline">
              See plans
            </Link>
          </p>
        </Card>
      ) : null}

      <Card>
        <CardHeader title={files.length ? `Files (${files.length})` : "Files"} />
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
                    {canDelete ? <DeleteFileButton fileId={file.id} name={file.name} /> : null}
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
