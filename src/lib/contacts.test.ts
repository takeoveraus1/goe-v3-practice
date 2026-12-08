import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PreviewSheet } from "@/config/files";
import {
  CONTACT_FIELDS,
  contactKeys,
  guessMapping,
  guessTarget,
  importableSheets,
  looksLikePhone,
  parseContactForm,
  parseLooseDate,
  planImport,
  rowToContact,
  socialHref,
  telHref,
} from "./contacts";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
};

describe("parseContactForm", () => {
  it("keeps what's typed, tidied, with blanks as nothing", () => {
    const result = parseContactForm(
      form({ name: "  Jamie   Example ", role: "Head coach", email: "jamie@example.com", phone: "+1 (555) 010-0199", lastContact: "2026-12-01", notes: " Line one\r\nLine two " }),
      "2026-12-08",
    );
    expect(result).toEqual({
      ok: true,
      values: {
        name: "Jamie Example",
        role: "Head coach",
        organization: null,
        level: null,
        email: "jamie@example.com",
        phone: "+1 (555) 010-0199",
        social: null,
        howMet: null,
        lastContact: "2026-12-01",
        nextStep: null,
        notes: "Line one\nLine two",
      },
    });
  });

  it("needs a name, and checks emails, phones and dates", () => {
    const result = parseContactForm(form({ name: " ", email: "not-an-email", phone: "call me", lastContact: "2026-12-09" }), "2026-12-08");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual(["email", "lastContact", "name", "phone"]);
    expect(result.fieldErrors.lastContact).toContain("future");
  });

  it("limits how long things can be", () => {
    const result = parseContactForm(form({ name: "x".repeat(121) }), "2026-12-08");
    expect(result.ok || result.fieldErrors.name).toBe("Keep this under 120 characters.");
  });
});

describe("small helpers", () => {
  it("knows a phone number when it sees one", () => {
    expect(looksLikePhone("0400 000 000")).toBe(true);
    expect(looksLikePhone("+61 491 570 006")).toBe(true);
    expect(looksLikePhone("(555) 010-0199 ext 4")).toBe(true);
    expect(looksLikePhone("12")).toBe(false);
    expect(looksLikePhone("Head coach")).toBe(false);
  });

  it("makes links for socials and phones", () => {
    expect(socialHref("@examplecoach")).toBeNull();
    expect(socialHref("instagram.com/examplecoach")).toBe("https://instagram.com/examplecoach");
    expect(socialHref("https://x.com/examplecoach")).toBe("https://x.com/examplecoach");
    expect(socialHref("javascript:alert(1)")).toBeNull();
    expect(telHref("+61 491 570 006")).toBe("tel:+61491570006");
    expect(telHref("0400 000 000")).toBe("tel:0400000000");
  });

  it("spots the same person twice by email, or by name and team", () => {
    const same = (a: Parameters<typeof contactKeys>[0], b: Parameters<typeof contactKeys>[0]) => contactKeys(a).some((k) => contactKeys(b).includes(k));
    expect(same({ name: "A", email: "Coach@Example.com", organization: null }, { name: "B", email: "coach@example.com ", organization: "X" })).toBe(true);
    expect(same({ name: "Sam  Lee", email: null, organization: "Club" }, { name: "sam lee", email: "sam@example.com", organization: "club" })).toBe(true);
    expect(same({ name: "Sam Lee", email: null, organization: "Club" }, { name: "Sam Lee", email: null, organization: "Other" })).toBe(false);
  });

  it("reads dates the way people type them", () => {
    expect(parseLooseDate("2026-11-20")).toBe("2026-11-20");
    expect(parseLooseDate("20/11/2026")).toBe("2026-11-20");
    expect(parseLooseDate("3/4/26")).toBe("2026-04-03"); // day first
    expect(parseLooseDate("11/20/2026")).toBe("2026-11-20"); // can only be month first
    expect(parseLooseDate("20 Nov 2026")).toBe("2026-11-20");
    expect(parseLooseDate("November 20th, 2026")).toBe("2026-11-20");
    expect(parseLooseDate("31/02/2026")).toBeNull();
    expect(parseLooseDate("last week")).toBeNull();
  });
});

describe("reading a spreadsheet's columns", () => {
  it("places our own template's columns exactly", () => {
    const [header] = readFileSync("public/templates/goe-contacts-template.csv", "utf8").split("\n");
    const headers = header.split(",");
    expect(guessMapping({ name: "Sheet", headers, rows: [], totalRows: 0 })).toEqual(CONTACT_FIELDS.map((f) => f.key));
  });

  it("understands the usual ways columns are named", () => {
    const cases: [string, string][] = [
      ["Coach Name", "name"],
      ["First Name", "firstName"],
      ["Surname", "lastName"],
      ["Job title", "role"],
      ["Position", "role"],
      ["School", "organization"],
      ["Team name", "organization"],
      ["Division", "level"],
      ["E-mail address", "email"],
      ["Contact email", "email"],
      ["Mobile", "phone"],
      ["Contact number", "phone"],
      ["Twitter", "social"],
      ["Last contacted", "lastContact"],
      ["Follow up", "nextStep"],
      ["Where we met", "howMet"],
      ["Comments", "notes"],
      ["#", "skip"],
    ];
    for (const [header, target] of cases) expect(guessTarget(header, []), header).toBe(target);
  });

  it("looks at what's in a column when its name says nothing", () => {
    expect(guessTarget("Column 3", ["a@example.com", "b@example.org"])).toBe("email");
    expect(guessTarget("Column 4", ["0400 000 000", "+61 491 570 006"])).toBe("phone");
    expect(guessTarget("Column 5", ["@one", "@two"])).toBe("social");
    expect(guessTarget("State", ["NSW", "VIC"])).toBeNull();
  });

  it("puts unknown columns in the notes, and uses the first one as the name when nothing else is", () => {
    const sheet: PreviewSheet = { name: "S", headers: ["Head coach", "State", "Email"], rows: [["Jamie Example", "NSW", "jamie@example.com"]], totalRows: 1 };
    expect(guessMapping(sheet)).toEqual(["name", "notes", "email"]);
  });
});

describe("turning rows into contacts", () => {
  const headers = ["First", "Last", "School", "Email", "Phone", "Last contact", "State", "Notes"];
  const mapping = guessMapping({ name: "S", headers, rows: [], totalRows: 0 });

  it("fills each box, and keeps the rest in the notes", () => {
    expect(mapping).toEqual(["firstName", "lastName", "organization", "email", "phone", "lastContact", "notes", "notes"]);
    const contact = rowToContact(headers, ["Jamie", "Example", "Example University", "jamie@example.com", "0400 000 000", "20/11/2026", "NSW", "Met at camp"], mapping);
    expect(contact).toMatchObject({
      name: "Jamie Example",
      organization: "Example University",
      email: "jamie@example.com",
      phone: "0400 000 000",
      lastContact: "2026-11-20",
      notes: "State: NSW\nMet at camp",
    });
  });

  it("keeps an email or date that isn't one in the notes instead of losing it", () => {
    const contact = rowToContact(headers, ["Jamie", "", "", "ask the club", "", "sometime in March", "", ""], mapping);
    expect(contact).toMatchObject({ name: "Jamie", email: null, lastContact: null, notes: "Email: ask the club\nLast contact: sometime in March" });
  });

  it("names a contact after the team or email when there's no name, and skips empty rows", () => {
    expect(rowToContact(headers, ["", "", "Recruiting office", "", "", "", "", ""], mapping)?.name).toBe("Recruiting office");
    expect(rowToContact(headers, ["", "", "", "office@example.com", "", "", "", ""], mapping)?.name).toBe("office@example.com");
    expect(rowToContact(headers, ["", "", "", "", "", "", "NSW", "just a note"], mapping)).toBeNull();
  });

  it("leaves out people already on the list, repeats in the file, empty rows and anything past the limit", () => {
    const sheet: PreviewSheet = {
      name: "S",
      headers: ["Name", "Email"],
      rows: [
        ["Already Here", "here@example.com"],
        ["New One", "one@example.com"],
        ["New One Again", "ONE@example.com"],
        ["", ""],
        ["New Two", "two@example.com"],
        ["New Three", "three@example.com"],
      ],
      totalRows: 6,
    };
    const plan = planImport(sheet, ["name", "email"], contactKeys({ name: "Someone", email: "here@example.com", organization: null }), 2);
    expect(plan.contacts.map((c) => c.name)).toEqual(["New One", "New Two"]);
    expect(plan).toMatchObject({ duplicates: 2, empty: 1, overLimit: 1 });
  });
});

describe("importableSheets", () => {
  it("takes spreadsheet sheets with rows, and Word tables", () => {
    expect(
      importableSheets({
        v: 1,
        kind: "table",
        sheets: [
          { name: "A", headers: ["Name"], rows: [["x"]], totalRows: 1 },
          { name: "Empty", headers: ["Name"], rows: [], totalRows: 0 },
        ],
      }).map((s) => s.name),
    ).toEqual(["A"]);
    expect(
      importableSheets({
        v: 1,
        kind: "doc",
        blocks: [
          { type: "heading", text: "Coaches" },
          { type: "table", rows: [["Name", ""], ["Jamie", "jamie@example.com", "extra"]] },
          { type: "table", rows: [["Only a header"]] },
        ],
      }),
    ).toEqual([{ name: "Table 1", headers: ["Name", "Column 2", "Column 3"], rows: [["Jamie", "jamie@example.com", "extra"]], totalRows: 1 }]);
    expect(importableSheets({ v: 1, kind: "pdf" })).toEqual([]);
  });
});
