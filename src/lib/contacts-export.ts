import "server-only";
import writeXlsxFile from "write-excel-file/node";
import { CONTACT_FIELDS } from "./contacts";
import type { ContactItem } from "./contacts-data";

const WIDTHS: Partial<Record<(typeof CONTACT_FIELDS)[number]["key"], number>> = {
  name: 24,
  role: 18,
  organization: 28,
  level: 16,
  email: 30,
  phone: 18,
  social: 20,
  howMet: 26,
  lastContact: 14,
  nextStep: 30,
  notes: 50,
};

/**
 * A player's contacts as an Excel workbook, with the same columns as our
 * template – so it can be filled in elsewhere and uploaded again. Every cell is
 * plain text (or a date), so nothing in it can run as a formula.
 */
export async function contactsWorkbook(contacts: ContactItem[]): Promise<Buffer> {
  const header = CONTACT_FIELDS.map((f) => ({ value: f.label, fontWeight: "bold" as const }));
  const rows = contacts.map((c) =>
    CONTACT_FIELDS.map(({ key }) => {
      const value = c[key];
      if (!value) return null;
      if (key === "lastContact") return { value: new Date(`${value}T00:00:00Z`), type: Date, format: "d mmm yyyy" };
      return { value, type: String, wrap: key === "notes" };
    }),
  );
  return writeXlsxFile([header, ...rows], {
    sheet: "Contacts",
    columns: CONTACT_FIELDS.map((f) => ({ width: WIDTHS[f.key] ?? 16 })),
    stickyRowsCount: 1,
  }).toBuffer();
}
