import type { ReactNode } from "react";

/**
 * Text from an uploaded file, with emails, phone numbers and web links made
 * tappable. Only mailto:, tel: and http(s) links are ever made.
 */

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i;
const WEB = /^(https?:\/\/|www\.)[^\s<>"]+$/i;
const PHONE = /^\+?[\d\s().-]+$/;

const link = "text-practice underline-offset-2 hover:underline";

function hrefFor(value: string): { href: string; external: boolean } | null {
  if (EMAIL.test(value)) return { href: `mailto:${value}`, external: false };
  if (WEB.test(value)) return { href: /^www\./i.test(value) ? `https://${value}` : value, external: true };
  const digits = value.replace(/\D/g, "");
  if (PHONE.test(value) && digits.length >= 8 && digits.length <= 15) return { href: `tel:${value.trim().startsWith("+") ? "+" : ""}${digits}`, external: false };
  return null;
}

function Linked({ value, href, external }: { value: string; href: string; external: boolean }) {
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={link}>
      {value}
    </a>
  ) : (
    <a href={href} className={link}>
      {value}
    </a>
  );
}

/** A spreadsheet cell: the whole cell becomes a link when it's an email, phone number or web address. */
export function CellText({ value }: { value: string }) {
  if (!value) return null;
  const target = hrefFor(value.trim());
  return target ? <Linked value={value} {...target} /> : <>{value}</>;
}

const IN_TEXT = /([^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[a-z]{2,}|https?:\/\/[^\s<>"]+|www\.[^\s<>"]+)/gi;

/** A sentence or paragraph: emails and web links inside it become links. */
export function LinkedText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(IN_TEXT)) {
    const start = match.index ?? 0;
    // Keep trailing full stops and brackets out of the link.
    const value = match[0].replace(/[.,!?)\]]+$/, "");
    const target = hrefFor(value);
    if (!target) continue;
    parts.push(text.slice(last, start), <Linked key={start} value={value} {...target} />);
    last = start + value.length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}
