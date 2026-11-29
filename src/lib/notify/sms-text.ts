/**
 * What a reminder text looks like, and how many SMS "segments" it costs.
 *
 * Text messages are billed per segment: 160 characters, or 153 each when a
 * message is split. That only holds for the plain GSM-7 alphabet. One curly
 * quote, en dash or emoji switches the whole message to UCS-2, where a segment
 * is just 70 (or 67) characters – so we swap those for plain equivalents.
 */
import type { OutgoingMessage } from "./channel";

const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€";
const GSM = new Set([...GSM_BASIC, ...GSM_EXTENDED]);

const REPLACEMENTS: Array<[RegExp, string]> = [
  [/[‘’‚′´`]/g, "'"],
  [/[“”„″]/g, '"'],
  [/[‐-―−]/g, "-"],
  [/…/g, "..."],
  [/[  -​  　]/g, " "],
  [/[•·]/g, "-"],
];

/** Plain-alphabet version of `text`: smart punctuation made plain, accents dropped, emoji removed. */
export function toGsm7(text: string): string {
  let out = text;
  for (const [pattern, plain] of REPLACEMENTS) out = out.replace(pattern, plain);
  return [...out]
    .map((ch) => {
      if (GSM.has(ch)) return ch;
      const stripped = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return [...stripped].every((c) => GSM.has(c)) ? stripped : "";
    })
    .join("")
    .replace(/ {2,}/g, " ");
}

/** How many SMS segments `text` is billed as. */
export function smsSegments(text: string): number {
  const chars = [...text];
  if (chars.every((c) => GSM.has(c))) {
    const length = chars.reduce((n, c) => n + (GSM_EXTENDED.includes(c) ? 2 : 1), 0);
    return length <= 160 ? 1 : Math.ceil(length / 153);
  }
  const units = text.length; // UTF-16 code units
  return units <= 70 ? 1 : Math.ceil(units / 67);
}

/** The text a player receives: the reminder, a link to log it, and a link to stop texts. */
export function renderSms(message: Pick<OutgoingMessage, "text" | "linkUrl" | "stopUrl">): string {
  return toGsm7([message.text, message.linkUrl ? `Log it: ${message.linkUrl}` : "", `Stop texts: ${message.stopUrl}`].filter(Boolean).join("\n"));
}
