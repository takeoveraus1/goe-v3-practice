import "server-only";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { DEFAULT_TIMEZONE } from "@/config/app";
import { db } from "@/db";
import { users, v3Categories, v3NotificationPrefs, v3Notifications, v3Sessions, type ReminderMode } from "@/db/schema";
import { appBaseUrl } from "@/lib/app-url";
import { signValue } from "@/lib/auth/session-token";
import { addDays, startOfWeek } from "@/lib/dates";
import { emailChannel } from "@/lib/notify/email";
import type { NotificationChannel } from "@/lib/notify/channel";
import { localNow } from "@/lib/schedule/time";
import { dailyDigest, sessionReminder, type MessageSession } from "./message";
import { dueReminders } from "./plan";

/**
 * One pass of the reminder job: work out which reminders are due (in each
 * player's own time zone), add them to the outbox (the dedupe key makes a
 * reminder go in only once), then send whatever is waiting.
 *
 * Safe to run as often as you like – every 5–10 minutes is ideal.
 */

const MAX_ATTEMPTS = 3;

export interface ReminderRunSummary {
  ranAt: string;
  emailConfigured: boolean;
  athletesChecked: number;
  queued: number;
  sent: number;
  skipped: number;
  failed: number;
}

/** Demo accounts use addresses that don't exist (…@goe.test) – never email them. */
export function isDemoAddress(email: string): boolean {
  return /\.(test|example|invalid|localhost)$/i.test(email.trim()) || /@example\.(com|org|net)$/i.test(email.trim());
}

export function stopPath(athleteId: string, token: string): string {
  return `/reminders/stop?a=${encodeURIComponent(athleteId)}&t=${token}`;
}

export async function stopToken(athleteId: string): Promise<string> {
  return signValue(`reminders-stop:${athleteId}`);
}

export async function runReminders(now: Date = new Date(), channel: NotificationChannel = emailChannel): Promise<ReminderRunSummary> {
  const summary: ReminderRunSummary = {
    ranAt: now.toISOString(),
    emailConfigured: channel.isConfigured(),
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
      db.query.users.findMany({ columns: { id: true, name: true, timeZone: true }, where: inArray(users.id, athleteIds) }),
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
      const mode: ReminderMode = prefs.find((p) => p.athleteId === person.id)?.mode ?? "per_session";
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
        const inserted = await db
          .insert(v3Notifications)
          .values({
            athleteId: person.id,
            kind: reminder.kind,
            channel: channel.name,
            dedupeKey: reminder.dedupeKey,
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

  // 2. Send whatever is waiting in the outbox.
  const pending = await db.query.v3Notifications.findMany({ where: eq(v3Notifications.status, "pending"), limit: 200 });
  if (pending.length) {
    const recipients = await db.query.users.findMany({
      columns: { id: true, name: true, email: true },
      where: inArray(users.id, [...new Set(pending.map((n) => n.athleteId))]),
    });
    for (const n of pending) {
      const to = recipients.find((r) => r.id === n.athleteId);
      const finish = (patch: Partial<typeof v3Notifications.$inferInsert>) => db.update(v3Notifications).set(patch).where(eq(v3Notifications.id, n.id));
      if (!to || isDemoAddress(to.email)) {
        await finish({ status: "skipped", lastError: "Demo account – no email sent." });
        summary.skipped++;
        continue;
      }
      if (!channel.isConfigured()) {
        await finish({ status: "skipped", lastError: "Email isn't switched on yet (RESEND_API_KEY / EMAIL_FROM not set)." });
        summary.skipped++;
        continue;
      }
      const result = await channel.send({
        to: to.email,
        toName: to.name,
        subject: n.subject,
        text: n.bodyText,
        linkUrl: n.linkUrl,
        linkLabel: n.kind === "daily_digest" ? "Log today's sessions" : "Log this session",
        stopUrl: `${base}${stopPath(n.athleteId, await stopToken(n.athleteId))}`,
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
