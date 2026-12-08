import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, cleanFileName, extensionOf, fileLabel, fileTypeFor, formatBytes, uploadProblem } from "./files";

describe("contacts list uploads", () => {
  it("takes the kinds of file that can be shown on screen, and decides the type itself", () => {
    expect(fileTypeFor("My Contacts.XLSX")).toMatchObject({ type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", viewAs: "table" });
    expect(fileTypeFor("coaches.csv")).toMatchObject({ label: "Spreadsheet (CSV)", viewAs: "table" });
    expect(fileTypeFor("list.pdf")).toMatchObject({ type: "application/pdf", viewAs: "pdf" });
    expect(fileTypeFor("list.docx")?.viewAs).toBe("doc");
    expect(fileTypeFor("photo.jpg")?.viewAs).toBe("image");
    expect(uploadProblem("coaches.csv", 1000)).toBeNull();
  });

  it("explains what to do with files that can't be shown", () => {
    expect(uploadProblem("list.numbers", 1000)).toContain("File → Export To → Excel");
    expect(uploadProblem("old.xls", 1000)).toContain("Excel workbook (.xlsx) or CSV");
    expect(uploadProblem("letter.doc", 1000)).toContain("Word document (.docx) or PDF");
    expect(uploadProblem("photo.HEIC", 1000)).toContain("JPG or PNG");
    expect(uploadProblem("big.pdf", MAX_FILE_BYTES + 1)).toContain("the limit is 4 MB");
    // Older uploads of those kinds still get a sensible label.
    expect(fileLabel("list.numbers")).toBe("Numbers spreadsheet");
    expect(fileLabel("mystery.bin")).toBe("File");
  });

  it("refuses anything that could run in a browser or on a computer", () => {
    for (const name of ["page.html", "image.svg", "script.js", "setup.exe", "contacts", "contacts.csv.html", "photo.heic"]) expect(fileTypeFor(name), name).toBeNull();
  });

  it("keeps names safe: no folders, no control characters, not too long", () => {
    expect(cleanFileName("C:\\Users\\mia\\contacts.csv")).toBe("contacts.csv");
    expect(cleanFileName("../../etc/contacts.csv")).toBe("contacts.csv");
    expect(cleanFileName('my "best"\u0000 list.xlsx')).toBe("my best list.xlsx");
    const long = cleanFileName(`${"a".repeat(300)}.xlsx`);
    expect(long.length).toBeLessThanOrEqual(120);
    expect(extensionOf(long)).toBe("xlsx");
  });

  it("stays under Vercel's 4.5 MB request limit", () => {
    expect(MAX_FILE_BYTES).toBeLessThan(4.5 * 1024 * 1024);
    expect(formatBytes(MAX_FILE_BYTES)).toBe("4 MB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1.5 MB");
    expect(formatBytes(2048)).toBe("2 KB");
  });
});
