import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, cleanFileName, extensionOf, fileTypeFor, formatBytes } from "./files";

describe("contacts list uploads", () => {
  it("takes spreadsheets, documents and photos, and decides the type itself", () => {
    expect(fileTypeFor("My Contacts.XLSX")?.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(fileTypeFor("coaches.csv")?.label).toBe("Spreadsheet (CSV)");
    expect(fileTypeFor("list.pdf")?.type).toBe("application/pdf");
    expect(fileTypeFor("photo.HEIC")?.label).toBe("Photo");
  });

  it("refuses anything that could run in a browser or on a computer", () => {
    for (const name of ["page.html", "image.svg", "script.js", "setup.exe", "contacts", "contacts.csv.html"]) expect(fileTypeFor(name), name).toBeNull();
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
