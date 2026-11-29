import "server-only";
import type { NotificationChannel, SendResult } from "./channel";
import { renderSms } from "./sms-text";

/**
 * Text messages via Twilio (https://www.twilio.com). Switched off until these are set:
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN – from the Twilio console
 *   TWILIO_FROM – who the text is from: a Twilio number (+61…) or an approved
 *                 sender name such as "GOE" (one-way: players can't reply)
 *   …or TWILIO_MESSAGING_SERVICE_SID instead of TWILIO_FROM.
 */

/** Twilio error codes that won't succeed on a retry (bad or opted-out number, region off, …). */
const PERMANENT_ERRORS = new Set([21211, 21408, 21610, 21612, 21614, 21606, 21659]);

export const smsChannel: NotificationChannel = {
  name: "sms",
  isConfigured() {
    return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_FROM || process.env.TWILIO_MESSAGING_SERVICE_SID));
  },
  async send(message): Promise<SendResult> {
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    const body = new URLSearchParams({ To: message.to, Body: renderSms(message) });
    if (process.env.TWILIO_MESSAGING_SERVICE_SID) body.set("MessagingServiceSid", process.env.TWILIO_MESSAGING_SERVICE_SID);
    else body.set("From", process.env.TWILIO_FROM!);
    try {
      const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      if (response.ok) return { ok: true };
      const detail = (await response.text()).slice(0, 300);
      let code: number | undefined;
      try {
        code = (JSON.parse(detail) as { code?: number }).code;
      } catch {
        // Not JSON – keep the raw text.
      }
      const retryable = (response.status === 429 || response.status >= 500) && !(code && PERMANENT_ERRORS.has(code));
      return { ok: false, error: `Twilio ${response.status}${code ? ` (${code})` : ""}: ${detail}`, retryable };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error), retryable: true };
    }
  },
};
