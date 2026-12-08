/**
 * Files players can upload (their contact list of coaches, scouts and so on).
 * Shared by the upload form (browser) and the server, which checks again.
 */

export const CONTACT_FILE_KINDS = ["contacts"] as const;

/** Vercel caps a request at 4.5 MB, so files stay under 4 MB. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES_PER_PLAYER = 20;

/** What can be uploaded, by extension. The content type sent back on download comes from here. */
const FILE_TYPES: Record<string, { type: string; label: string }> = {
  csv: { type: "text/csv", label: "Spreadsheet (CSV)" },
  xlsx: { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Excel spreadsheet" },
  xls: { type: "application/vnd.ms-excel", label: "Excel spreadsheet" },
  ods: { type: "application/vnd.oasis.opendocument.spreadsheet", label: "Spreadsheet" },
  numbers: { type: "application/vnd.apple.numbers", label: "Numbers spreadsheet" },
  pdf: { type: "application/pdf", label: "PDF" },
  doc: { type: "application/msword", label: "Word document" },
  docx: { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word document" },
  pages: { type: "application/vnd.apple.pages", label: "Pages document" },
  txt: { type: "text/plain", label: "Text file" },
  rtf: { type: "application/rtf", label: "Text document" },
  png: { type: "image/png", label: "Photo" },
  jpg: { type: "image/jpeg", label: "Photo" },
  jpeg: { type: "image/jpeg", label: "Photo" },
  heic: { type: "image/heic", label: "Photo" },
  webp: { type: "image/webp", label: "Photo" },
};

/** For the file picker's `accept`. */
export const ACCEPTED_FILES = Object.keys(FILE_TYPES)
  .map((ext) => `.${ext}`)
  .join(",");

export function extensionOf(name: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  return match ? match[1].toLowerCase() : "";
}

/** The type and label for a file name, or null when that kind of file can't be uploaded. */
export function fileTypeFor(name: string): { type: string; label: string } | null {
  return FILE_TYPES[extensionOf(name)] ?? null;
}

/** A file name that's safe to keep and send back: no folders, no control characters, not too long. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, "").replace(/\s+/g, " ").trim();
  if (cleaned.length <= 120) return cleaned || "file";
  const ext = extensionOf(cleaned);
  return `${cleaned.slice(0, 115 - ext.length).trim()}….${ext}`;
}

/** "320 KB", "1.4 MB" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}
