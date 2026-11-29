/**
 * Mobile numbers for text reminders. Stored in international (E.164) format,
 * e.g. +61412345678. People can type them the way they normally would:
 * "0412 345 678" is read as an Australian mobile; anything starting with + (or
 * 00) is taken as international.
 */

/** The country an un-prefixed number belongs to. The app is Australian for now. */
const DEFAULT_COUNTRY_CODE = "61";

export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (/[^\d\s()+.-]/.test(raw)) return null;
  let digits = raw.replace(/[\s().-]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if ((digits.match(/\+/g) ?? []).length > 1 || (digits.includes("+") && !digits.startsWith("+"))) return null;

  let e164: string;
  if (digits.startsWith("+")) {
    e164 = digits;
  } else if (DEFAULT_COUNTRY_CODE === "61" && /^0[1-9]\d{8}$/.test(digits)) {
    e164 = `+61${digits.slice(1)}`; // 0412 345 678 → +61 412 345 678
  } else if (DEFAULT_COUNTRY_CODE === "61" && /^4\d{8}$/.test(digits)) {
    e164 = `+61${digits}`; // 412 345 678
  } else {
    return null;
  }
  // Australian numbers written as +61 0412… drop the trunk 0.
  e164 = e164.replace(/^\+610/, "+61");
  if (!/^\+[1-9]\d{7,14}$/.test(e164)) return null;
  if (e164.startsWith("+61") && e164.length !== 12) return null;
  return e164;
}

/** "+61 412 345 678" for Australian mobiles; other numbers as stored. */
export function formatPhone(e164: string): string {
  const au = /^\+61(4\d{2})(\d{3})(\d{3})$/.exec(e164);
  return au ? `+61 ${au[1]} ${au[2]} ${au[3]}` : e164;
}
