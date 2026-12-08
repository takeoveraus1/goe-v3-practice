/**
 * Files players can upload (their contact list of coaches, scouts and so on).
 * Shared by the upload form (browser) and the server, which checks again.
 *
 * Only kinds of file the platform can show on screen are taken, so every upload
 * can be viewed without opening the file itself.
 */

export const CONTACT_FILE_KINDS = ["contacts"] as const;

/** Vercel caps a request at 4.5 MB, so files stay under 4 MB. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES_PER_PLAYER = 20;

/** How a kind of file is shown on the platform. */
export type ViewAs = "table" | "doc" | "text" | "pdf" | "image";

interface FileType {
  type: string;
  label: string;
  viewAs: ViewAs;
}

/** What can be uploaded, by extension. The content type sent back on download comes from here. */
const FILE_TYPES: Record<string, FileType> = {
  csv: { type: "text/csv", label: "Spreadsheet (CSV)", viewAs: "table" },
  xlsx: { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Excel spreadsheet", viewAs: "table" },
  pdf: { type: "application/pdf", label: "PDF", viewAs: "pdf" },
  docx: { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word document", viewAs: "doc" },
  txt: { type: "text/plain", label: "Text file", viewAs: "text" },
  png: { type: "image/png", label: "Photo", viewAs: "image" },
  jpg: { type: "image/jpeg", label: "Photo", viewAs: "image" },
  jpeg: { type: "image/jpeg", label: "Photo", viewAs: "image" },
  webp: { type: "image/webp", label: "Photo", viewAs: "image" },
};

/** Kinds that used to be taken (before files were shown on screen) – still listed and downloadable. */
const OLDER_LABELS: Record<string, string> = {
  xls: "Excel spreadsheet",
  ods: "Spreadsheet",
  numbers: "Numbers spreadsheet",
  doc: "Word document",
  pages: "Pages document",
  rtf: "Text document",
  heic: "Photo",
};

/** For the file picker's `accept`. HEIC is left out on purpose: iPhones then send photos as JPG. */
export const ACCEPTED_FILES = Object.keys(FILE_TYPES)
  .map((ext) => `.${ext}`)
  .join(",");

export const ACCEPTED_SUMMARY = "Excel, CSV, PDF, Word (.docx) or a photo";

export function extensionOf(name: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  return match ? match[1].toLowerCase() : "";
}

/** The type, label and way of showing a file, or null when that kind of file can't be uploaded. */
export function fileTypeFor(name: string): FileType | null {
  return FILE_TYPES[extensionOf(name)] ?? null;
}

/** "Excel spreadsheet", "PDF", … – also for older uploads of kinds no longer taken. */
export function fileLabel(name: string): string {
  const ext = extensionOf(name);
  return FILE_TYPES[ext]?.label ?? OLDER_LABELS[ext] ?? "File";
}

/** Why a file can't be uploaded, and what to do instead. Null when it's fine. */
export function uploadProblem(name: string, size: number): string | null {
  const ext = extensionOf(name);
  if (!FILE_TYPES[ext]) {
    switch (ext) {
      case "numbers":
        return "Numbers files can't be shown on the platform. In Numbers, choose File → Export To → Excel, then upload that.";
      case "xls":
      case "ods":
        return "That's an older spreadsheet format. Save it as an Excel workbook (.xlsx) or CSV, then upload that.";
      case "doc":
      case "pages":
      case "rtf":
        return "That kind of document can't be shown on the platform. Save it as a Word document (.docx) or PDF, then upload that.";
      case "heic":
      case "heif":
        return "That photo format can't be shown in every browser. Save it as a JPG or PNG, then upload that.";
      default:
        return `That kind of file can't be uploaded. Use ${ACCEPTED_SUMMARY}.`;
    }
  }
  if (size > MAX_FILE_BYTES) return `That file is ${formatBytes(size)} – the limit is ${formatBytes(MAX_FILE_BYTES)}.`;
  return null;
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

// ── What's shown on screen ──────────────────────────────────────────────────

/** One sheet of a spreadsheet, as text. `totalRows` counts rows beyond the ones kept. */
export interface PreviewSheet {
  name: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
}

/** A Word document as plain blocks – no formatting, no images, nothing that could run. */
export type DocBlock = { type: "heading" | "paragraph" | "item"; text: string } | { type: "table"; rows: string[][] };

/**
 * What a file looks like on the platform, worked out once when it's uploaded.
 * PDFs and photos are drawn from the file itself, so only their kind is kept.
 */
export type FilePreview =
  | { v: 1; kind: "table"; sheets: PreviewSheet[] }
  | { v: 1; kind: "doc"; blocks: DocBlock[] }
  | { v: 1; kind: "text"; text: string }
  | { v: 1; kind: "pdf" }
  | { v: 1; kind: "image" }
  | { v: 1; kind: "none"; reason: string };

export const PREVIEW_VERSION = 1;

export interface ReadLimits {
  sheets: number;
  rows: number;
  columns: number;
  cellChars: number;
  docBlocks: number;
  textChars: number;
  /** Keep line breaks inside a cell (otherwise every cell is one line). */
  lines: boolean;
}

/** Limits on what's kept for showing (the file itself is always kept whole). */
export const PREVIEW_LIMITS: ReadLimits = { sheets: 10, rows: 1000, columns: 26, cellChars: 300, docBlocks: 2000, textChars: 200_000, lines: false };

/** Reading a file's rows into the contacts list: as much as the list can hold, nothing cut short. */
export const IMPORT_LIMITS: ReadLimits = { sheets: 10, rows: 2000, columns: 40, cellChars: 2000, docBlocks: 2000, textChars: 0, lines: true };
