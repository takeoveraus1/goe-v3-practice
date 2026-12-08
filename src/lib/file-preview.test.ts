import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { IMPORT_LIMITS } from "@/config/files";

vi.mock("server-only", () => ({}));
const { makePreview, toSheet } = await import("./file-preview");

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`);

describe("showing uploaded files on the platform", () => {
  it("turns a CSV into a table and keeps numbers exactly as typed", async () => {
    const csv = "﻿Name,Phone,Last contact\nExample Coach,0400 000 000,2026-11-20\n,,\nSample Scout,+61 491 570 006,\n";
    const preview = await makePreview("college coaches.csv", Buffer.from(csv));
    expect(preview).toEqual({
      v: 1,
      kind: "table",
      sheets: [
        {
          name: "college coaches",
          headers: ["Name", "Phone", "Last contact"],
          rows: [
            ["Example Coach", "0400 000 000", "2026-11-20"],
            ["Sample Scout", "+61 491 570 006", ""],
          ],
          totalRows: 2,
        },
      ],
    });
  });

  it("reads every sheet of an Excel workbook, with dates as dates", async () => {
    const preview = await makePreview("contacts.xlsx", fixture("contacts.xlsx"));
    expect(preview.kind).toBe("table");
    if (preview.kind !== "table") return;
    expect(preview.sheets.map((s) => s.name)).toEqual(["College coaches", "Trainers"]);
    const [coaches] = preview.sheets;
    expect(coaches.headers).toEqual(["Name", "Role", "School", "Email", "Phone", "Last contact"]);
    expect(coaches.rows[0]).toEqual(["Example Coach", "Head coach", "Example University", "coach@example.com", "0400 000 000", "20 Nov 2026"]);
    expect(coaches.rows).toHaveLength(2);
  });

  it("turns a Word document into headings, paragraphs, list items and tables", async () => {
    const preview = await makePreview("contacts.docx", fixture("contacts.docx"));
    expect(preview).toEqual({
      v: 1,
      kind: "doc",
      blocks: [
        { type: "heading", text: "My coach contacts" },
        { type: "paragraph", text: "Updated after state trials." },
        { type: "item", text: "Follow up with every coach by Friday" },
        {
          type: "table",
          rows: [
            ["Name", "Team", "Email"],
            ["Example Coach", "Example Club U18", "coach@example.com"],
          ],
        },
      ],
    });
  });

  it("shows PDFs and photos from the file itself – but only if they really are one", async () => {
    expect(await makePreview("contacts.pdf", fixture("contacts.pdf"))).toEqual({ v: 1, kind: "pdf" });
    expect(await makePreview("contacts.png", fixture("contacts.png"))).toEqual({ v: 1, kind: "image" });
    expect((await makePreview("sneaky.pdf", Buffer.from("<html><script>alert(1)</script>"))).kind).toBe("none");
    expect((await makePreview("sneaky.png", Buffer.from("<svg onload=alert(1)>"))).kind).toBe("none");
  });

  it("never throws on a broken file", async () => {
    const broken = await makePreview("broken.xlsx", Buffer.from("not really a spreadsheet"));
    expect(broken).toEqual({ v: 1, kind: "none", reason: "We couldn't read this file to show it here. You can still download it." });
    expect((await makePreview("broken.docx", Buffer.from("nope"))).kind).toBe("none");
  });

  it("keeps big sheets within limits", () => {
    const rows = [["Name", "", "Email"], ...Array.from({ length: 1500 }, (_, i) => [`Coach ${i}`, "", `c${i}@example.com`])];
    const sheet = toSheet("Big", rows);
    expect(sheet.headers).toEqual(["Name", "Email"]); // the empty column is dropped
    expect(sheet.rows).toHaveLength(1000);
    expect(sheet.totalRows).toBe(1500);
    expect(toSheet("Untitled", [["", "Email"], ["Coach", "c@example.com"]]).headers).toEqual(["Column 1", "Email"]);
  });

  it("reads everything, line breaks and all, when the rows are going into the contacts list", async () => {
    const long = "x".repeat(500);
    const csv = Buffer.from(`Name,Notes\nJamie,"First line\r\nSecond   line"\nSam,${long}\n`);
    const shown = await makePreview("c.csv", csv);
    const full = await makePreview("c.csv", csv, IMPORT_LIMITS);
    if (shown.kind !== "table" || full.kind !== "table") throw new Error("not a table");
    expect(shown.sheets[0].rows.map((r) => r[1].length)).toEqual([22, 300]);
    expect(full.sheets[0].rows).toEqual([
      ["Jamie", "First line\nSecond line"],
      ["Sam", long],
    ]);
  });

  it("reads plain text files", async () => {
    expect(await makePreview("notes.txt", Buffer.from("Coach A – 0400 000 000\nCoach B"))).toEqual({ v: 1, kind: "text", text: "Coach A – 0400 000 000\nCoach B" });
  });
});
