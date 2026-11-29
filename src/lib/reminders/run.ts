import "server-only";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { DEFAULT_TIMEZONE } from "@/config/app";
import { db } from "@/db";
import { users, v3Categories, v3NotificationPrefs, v3Notifications, v3Sessions, type NotificationChannelName, type ReminderMode } from "@/db/schema";
import { appBaseUrl } from "@/lib/app-url";
import { signValue } from "@/lib/auth/session-token";
import { addDays, startOfWeek } from "@/lib/dates";
import { emailChannel } from "@/lib/notify/email";
import type { NotificationChannel } from "@/lib/notify/channel";
import { smsChannel } from "@/lib/notify/sms";
import { localNow } from "@/lib/schedule/time";
import { dailyDigest, sessionReminder, type MessageSession } from "./message";
import { dueReminders } from "./plan";

/**
 * One pass of the reminder job: work out which reminders are due (in each
 * player's own time zone), add them to the outbox once per channel the player
 * has on – email, text or both (the dedupe key makes each go in only once) –
 * then send whatever is waiting.
 *
 * Reminders are due 15 minutes after a session ends, so run this every minute
 * for them to arrive on time. Running it more often never sends anything twice.
 */

const MAX_ATTEMPTS = 3;

export type Channels = Record<NotificationChannelName, NotificationChannel>;

const DEFAULT_CHANNELS: Channels = { email: emailChannel, sms: smsChannel };

const NOT_SWITCHED_ON: Record<NotificationChannelName, string> = {
  email: "Email isn't switched on yet (RESEND_API_KEY / EMAIL_FROM not set).",
  sms: "Texts aren't switched on yet (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM not set).",
};

export interface ReminderRunSummary {
  ranAt: string;
  emailConfigured: boolean;
  smsConfigured: boolean;
  athletesChecked: number;
  queued: number;
  sent: number;
  skipped: number;
  failed: number;
}

/** Demo accounts use addresses that don't exist (…@goe.test) – never email or text them. */
export function isDemoAddress(email: string): boolean {
  return /\.(test|example|invalid|localhost)$/i.test(email.trim()) || /@example\.(com|org|net)$/i.test(email.trim());
}

/** Email reminders keep the plain key; other channels add their name, e.g. "session:<id>:sms". */
export function channelDedupeKey(key: string, channel: NotificationChannelName): string {
  return channel === "email" ? key : `${key}:${channel}`;
}

/** The "stop" link in a reminder. `channel` stops just that channel; without it, all reminders. */
export function stopPath(athleteId: string, token: string, channel?: NotificationChannelName): string {
  return `/reminders/stop?a=${encodeURIComponent(athleteId)}&t=${token}${channel ? `&c=${channel}` : ""}`;
}

/** Signed per player. 64 bits is plenty for an unsubscribe link, and keeps texts short. */
export async function stopToken(athleteId: string): Promise<string> {
  return (await signValue(`reminders-stop:${athleteId}`)).slice(0, 16);
}

export async function runReminders(now: Date = new Date(), channels: Channels = DEFAULT_CHANNELS): Promise<ReminderRunSummary> {
  const summary: ReminderRunSummary = {
    ranAt: now.toISOString(),
    emailConfigured: channels.email.isConfigured(),
    smsConfigured: channels.sms.isConfigured(),
    athletesChecked: 0,
    queued: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
  };
  const fallbackZone = process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
  const base = appBaseUrl();

  // 1. Sessions around today in any time zone (UTC−12 … UTC+14).
  const utcToday = now.toISOString().slice(0, 10);
  const sessions = await db.query.v3Sessions.findMany({
    where: and(gte(v3Sessions.date, addDays(utcToday, -2)), lte(v3Sessions.date, addDays(utcToday, 1))),
    with: { log: { columns: { sessionId: true } } },
  });

  const athleteIds = [...new Set(sessions.map((s) => s.athleteId))];
  if (athleteIds.length) {
    const [people, prefs, categories] = await Promise.all([
      db.query.users.findMany({ columns: { id: true, name: true, timeZone: true, phone: true }, where: inArray(users.id, athleteIds) }),
      db.query.v3NotificationPrefs.findMany({ where: inArray(v3NotificationPrefs.athleteId, athleteIds) }),
      (() => {
        const blockIds = [...new Set(sessions.map((s) => s.blockId).filter((id): id is string => Boolean(id)))];
        return blockIds.length ? db.query.v3Categories.findMany({ where: inArray(v3Categories.blockId, blockIds) }) : Promise.resolve([]);
      })(),
    ]);
    const nameOf = new Map(categories.map((c) => [c.id, c.name]));
    const categoriesOfBlock = (blockId: string | null) => categories.filter((c) => c.blockId === blockId).sort((a, b) => a.position - b.position).map((c) => c.name);

    for (const person of people) {
      summary.athletesChecked++;
      const pref = prefs.find((p) => p.athleteId === person.id);
      const mode: ReminderMode = pref?.mode ?? "per_session";
      const wanted: NotificationChannelName[] = [
        ...(pref?.emailOn ?? true ? (["email"] as const) : []),
        ...(pref?.smsOn && person.phone ? (["sms"] as const) : []),
      ];
      if (wanted.length === 0) continue;
      const mine = sessions.filter((s) => s.athleteId === person.id);
      const nowLocal = localNow(person.timeZone || fallbackZone, now);
      const due = dueReminders(
        person.id,
        mode,
        mine.map((s) => ({ id: s.id, date: s.date, startTime: s.startTime, endTime: s.endTime, type: s.type, title: s.title, logged: Boolean(s.log) })),
        nowLocal,
      );
      const firstName = person.name.split(" ")[0] || person.name;

      for (const reminder of due) {
        const covered = reminder.sessionIds.map((id) => mine.find((s) => s.id === id)!);
        const asMessage = (s: (typeof covered)[number]): MessageSession => {
          const planned = s.plannedCategoryIds.map((id) => nameOf.get(id)).filter((n): n is string => Boolean(n));
          return { date: s.date, startTime: s.startTime, type: s.type, title: s.title, categoryNames: planned.length ? planned : categoriesOfBlock(s.blockId) };
        };
        const message =
          reminder.kind === "session_reminder"
            ? sessionReminder(firstName, asMessage(covered[0]), nowLocal.date)
            : dailyDigest(firstName, covered.map(asMessage), nowLocal.date);
        const linkUrl =
          reminder.kind === "session_reminder" ? `${base}/athlete/week/${covered[0].id}` : `${base}/athlete/week?week=${startOfWeek(nowLocal.date)}`;
        for (const channel of wanted) {
          const inserted = await db
            .insert(v3Notifications)
            .values({
              athleteId: person.id,
              kind: reminder.kind,
              channel,
              dedupeKey: channelDedupeKey(reminder.dedupeKey, channel),
              sessionIds: reminder.sessionIds,
              subject: message.subject,
              bodyText: message.text,
              linkUrl,
              createdAt: now.getTime(),
            })
            .onConflictDoNothing({ target: v3Notifications.dedupeKey })
            .returning({ id: v3Notifications.id });
          if (inserted.length) summary.queued++;
        }
      }
    }
  }

  // 2. Send whatever is waiting in the outbox.
  const pending = await db.query.v3Notifications.findMany({ where: eq(v3Notifications.status, "pending"), limit: 200 });
  if (pending.length) {
    const recipients = await db.query.users.findMany({
      columns: { id: true, name: true, email: true, phone: true },
      where: inArray(users.id, [...new Set(pending.map((n) => n.athleteId))]),
    });
    for (const n of pending) {
      const to = recipients.find((r) => r.id === n.athleteId);
      const finish = (patch: Partial<typeof v3Notifications.$inferInsert>) => db.update(v3Notifications).set(patch).where(eq(v3Notifications.id, n.id));
      if (!to || isDemoAddress(to.email)) {
        await finish({ status: "skipped", lastError: "Demo account – nothing sent." });
        summary.skipped++;
        continue;
      }
      const channel = channels[n.channel];
      const address = n.channel === "sms" ? to.phone : to.email;
      if (!address) {
        await finish({ status: "skipped", lastError: "No mobile number on the account." });
        summary.skipped++;
        continue;
      }
      if (!channel.isConfigured()) {
        await finish({ status: "skipped", lastError: NOT_SWITCHED_ON[n.channel] });
        summary.skipped++;
        continue;
      }
      const result = await channel.send({
        to: address,
        toName: to.name,
        subject: n.subject,
        text: n.bodyText,
        linkUrl: n.linkUrl,
        linkLabel: n.kind === "daily_digest" ? "Log today's sessions" : "Log this session",
        stopUrl: `${base}${stopPath(n.athleteId, await stopToken(n.athleteId), n.channel)}`,
      });
      const attempts = n.attempts + 1;
      if (result.ok) {
        await finish({ status: "sent", attempts, sentAt: Date.now(), lastError: null });
        summary.sent++;
      } else {
        const giveUp = !result.retryable || attempts >= MAX_ATTEMPTS;
        await finish({ status: giveUp ? "failed" : "pending", attempts, lastError: result.error });
        if (giveUp) summary.failed++;
      }
    }
  }

  return summary;
}
