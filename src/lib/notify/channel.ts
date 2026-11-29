/**
 * Where a reminder goes. Email is the only channel today; push notifications
 * can be added later as another channel without touching the reminder logic.
 */
import type { NotificationChannelName } from "@/db/schema";

export interface OutgoingMessage {
  to: string;
  toName: string;
  subject: string;
  text: string;
  /** "Log it" button target. */
  linkUrl: string | null;
  linkLabel: string;
  /** One-tap "stop these reminders" link. */
  stopUrl: string;
}

export type SendResult = { ok: true } | { ok: false; error: string; retryable: boolean };

export interface NotificationChannel {
  name: NotificationChannelName;
  /** False until the channel's account details are set; reminders are then skipped, not queued up. */
  isConfigured(): boolean;
  send(message: OutgoingMessage): Promise<SendResult>;
}
