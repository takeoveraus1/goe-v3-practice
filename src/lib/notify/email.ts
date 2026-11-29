import "server-only";
import type { NotificationChannel, OutgoingMessage, SendResult } from "./channel";

/**
 * Email via Resend (https://resend.com). Switched off until both are set:
 *   RESEND_API_KEY – from the Resend dashboard
 *   EMAIL_FROM     – a sender on a domain verified in Resend, e.g.
 *                    "G.O.E Collective <reminders@yourdomain.com>"
 * Optional: EMAIL_REPLY_TO.
 */
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderEmailHtml(message: OutgoingMessage): string {
  const button = message.linkUrl
    ? `<p style="margin:24px 0"><a href="${escapeHtml(message.linkUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${escapeHtml(message.linkLabel)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f5f7;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px">
<p style="margin:0 0 16px;font-size:13px;font-weight:700;letter-spacing:.04em;color:#2563eb">G.O.E NEXT LEVEL</p>
<p style="margin:0;font-size:16px;line-height:1.55">${escapeHtml(message.text)}</p>
${button}
<p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#6b7280">You're getting this because you have sessions on your G.O.E schedule. <a href="${escapeHtml(message.stopUrl)}" style="color:#6b7280">Stop reminder emails</a>.</p>
</div></body></html>`;
}

export function renderEmailText(message: OutgoingMessage): string {
  return [message.text, message.linkUrl ? `\n${message.linkLabel}: ${message.linkUrl}` : "", `\n\nStop reminder emails: ${message.stopUrl}`].join("");
}

export const emailChannel: NotificationChannel = {
  name: "email",
  isConfigured() {
    return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  },
  async send(message): Promise<SendResult> {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [message.to],
          subject: message.subject,
          text: renderEmailText(message),
          html: renderEmailHtml(message),
          ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
        }),
      });
      if (response.ok) return { ok: true };
      const detail = (await response.text()).slice(0, 300);
      return { ok: false, error: `Resend ${response.status}: ${detail}`, retryable: response.status === 429 || response.status >= 500 };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error), retryable: true };
    }
  },
};
