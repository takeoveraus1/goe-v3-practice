import "server-only";
import { DomUtils, ElementType, parseDocument } from "htmlparser2";
import mammoth from "mammoth";
import Papa from "papaparse";
import readXlsxFile from "read-excel-file/node";
import { PREVIEW_LIMITS, extensionOf, fileTypeFor, type DocBlock, type FilePreview, type PreviewSheet, type ReadLimits } from "@/config/files";

/**
 * Works out how an uploaded file is shown on the platform: spreadsheets become
 * tables, Word documents become plain text blocks, PDFs and photos are drawn
 * from the file itself. Never throws – a file that can't be read gets a reason
 * instead, and can still be downloaded.
 */

const CANT_READ = "We couldn't read this file to show it here. You can still download it.";

export async function makePreview(name: string, data: Buffer, L: ReadLimits = PREVIEW_LIMITS): Promise<FilePreview> {
  const type = fileTypeFor(name);
  if (!type) return { v: 1, kind: "none", reason: "This kind of file can't be shown on the platform. You can still download it." };
  try {
    switch (type.viewAs) {
      case "table":
        return { v: 1, kind: "table", sheets: extensionOf(name) === "csv" ? [csvSheet(name, data, L)] : await xlsxSheets(data, L) };
      case "doc":
        return { v: 1, kind: "doc", blocks: await docBlocks(data, L) };
      case "text":
        return { v: 1, kind: "text", text: decodeText(data).slice(0, L.textChars) };
      case "pdf":
        return data.subarray(0, 5).toString("latin1") === "%PDF-" ? { v: 1, kind: "pdf" } : { v: 1, kind: "none", reason: CANT_READ };
      case "image":
        return looksLikeImage(data) ? { v: 1, kind: "image" } : { v: 1, kind: "none", reason: CANT_READ };
    }
  } catch {
    return { v: 1, kind: "none", reason: CANT_READ };
  }
}

/** UTF-8 (with or without a byte-order mark), falling back to Windows' usual encoding for files saved from older Excel. */
function decodeText(data: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

function clean(value: unknown, L: ReadLimits): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return value.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  const s = String(value);
  const tidy = L.lines
    ? s
        .replace(/\r\n?/g, "\n")
        .replace(/[^\S\n]+/g, " ")
        .replace(/ *\n */g, "\n")
        .replace(/\n{3,}/g, "\n\n")
    : s.replace(/\s+/g, " ");
  return tidy.trim().slice(0, L.cellChars);
}

/** Rows of cells → a sheet: empty rows and columns dropped, the first row as headings, within the limits. */
export function toSheet(name: string, cells: unknown[][], L: ReadLimits = PREVIEW_LIMITS): PreviewSheet {
  const rows = cells.map((r) => r.map((c) => clean(c, L))).filter((r) => r.some((c) => c !== ""));
  const width = Math.max(0, ...rows.map((r) => r.length));
  const keep = [...Array(width).keys()].filter((i) => rows.some((r) => (r[i] ?? "") !== "")).slice(0, L.columns);
  const grid = rows.map((r) => keep.map((i) => r[i] ?? ""));
  const [head = [], ...body] = grid;
  return {
    name: name.slice(0, 60),
    headers: head.map((h, i) => h.replace(/\s+/g, " ") || `Column ${i + 1}`),
    rows: body.slice(0, L.rows),
    totalRows: body.length,
  };
}

function csvSheet(name: string, data: Buffer, L: ReadLimits): PreviewSheet {
  // Everything stays as typed – "0400 000 000" keeps its leading zero.
  const parsed = Papa.parse<string[]>(decodeText(data), { skipEmptyLines: "greedy", preview: L.rows + 1 });
  return toSheet(name.replace(/\.csv$/i, ""), parsed.data, L);
}

async function xlsxSheets(data: Buffer, L: ReadLimits): Promise<PreviewSheet[]> {
  // Numbers are kept as written in the cell rather than turned into floating point.
  const sheets = await readXlsxFile<string>(data, { parseNumber: (s) => s });
  const shown = sheets.map((s) => toSheet(s.sheet, s.data, L)).filter((s) => s.rows.length > 0 || s.headers.length > 0);
  return (shown.length ? shown : [toSheet(sheets[0]?.sheet ?? "Sheet 1", [], L)]).slice(0, L.sheets);
}

type DomNode = ReturnType<typeof parseDocument>["children"][number];
type DomElement = Extract<DomNode, { name: string; children: unknown }>;
const isElement = (node: DomNode): node is DomElement => node.type === ElementType.Tag;

const text = (node: Parameters<typeof DomUtils.textContent>[0]) => DomUtils.textContent(node).replace(/\s+/g, " ").trim();

/** Word → headings, paragraphs, list items and tables, as plain text. Images and links' targets are dropped. */
async function docBlocks(data: Buffer, L: ReadLimits): Promise<DocBlock[]> {
  const { value: html } = await mammoth.convertToHtml(
    { buffer: data },
    { externalFileAccess: false, convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
  );
  const blocks: DocBlock[] = [];
  const add = (block: DocBlock) => {
    if (blocks.length < L.docBlocks) blocks.push(block);
  };
  const walk = (nodes: DomNode[]) => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      const tag = node.name.toLowerCase();
      if (/^h[1-6]$/.test(tag)) {
        const t = text(node);
        if (t) add({ type: "heading", text: t.slice(0, L.cellChars) });
      } else if (tag === "ul" || tag === "ol") {
        for (const li of DomUtils.getElementsByTagName("li", node.children, false)) {
          const t = text(li);
          if (t) add({ type: "item", text: t });
        }
      } else if (tag === "table") {
        const rows = DomUtils.getElementsByTagName("tr", node.children, true).map((tr) =>
          DomUtils.getElements({ tag_name: (n) => n === "td" || n === "th" }, tr.children, false).map((cell) => text(cell).slice(0, L.cellChars)),
        );
        const kept = rows.filter((r) => r.some((c) => c !== "")).slice(0, L.rows + 1);
        if (kept.length) add({ type: "table", rows: kept });
      } else {
        const t = text(node);
        if (t) add({ type: "paragraph", text: t });
      }
    }
  };
  walk(parseDocument(html).children);
  return blocks;
}

function looksLikeImage(data: Buffer): boolean {
  const png = data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  const webp = data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP";
  return png || jpeg || webp;
}
