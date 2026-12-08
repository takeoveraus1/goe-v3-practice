import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { IMPORT_LIMITS } from "@/config/files";
import { CONTACT_FIELDS, guessMapping, planImport } from "./contacts";
import type { ContactItem } from "./contacts-data";
import { contactsWorkbook } from "./contacts-export";
import { makePreview } from "./file-preview";

const contact = (over: Partial<ContactItem>): ContactItem => ({
  id: crypto.randomUUID(),
  athleteId: "a",
  sourceFileId: null,
  createdAt: 0,
  updatedAt: null,
  name: "",
  role: null,
  organization: null,
  level: null,
  email: null,
  phone: null,
  social: null,
  howMet: null,
  lastContact: null,
  nextStep: null,
  notes: null,
  ...over,
});

describe("contactsWorkbook", () => {
  it("downloads as Excel that can be uploaded again and comes back the same", async () => {
    const contacts = [
      contact({ name: "Jamie Example", role: "Head coach", organization: "Harbour City College", email: "jamie@example.com", phone: "+61 491 570 156", lastContact: "2026-11-20", notes: "Line one\nLine two" }),
      contact({ name: "=SUM(1,1)", nextStep: "+call", social: "@scout" }),
    ];
    const data = await contactsWorkbook(contacts);
    const preview = await makePreview("contacts.xlsx", data, IMPORT_LIMITS);
    expect(preview.kind).toBe("table");
    if (preview.kind !== "table") return;
    const [sheet] = preview.sheets;
    expect(sheet.name).toBe("Contacts");
    const plan = planImport(sheet, guessMapping(sheet), [], 100);
    expect(plan.contacts).toEqual(contacts.map((c) => Object.fromEntries(CONTACT_FIELDS.map(({ key }) => [key, c[key]]))));
  });
});
