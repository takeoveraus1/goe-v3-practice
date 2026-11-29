import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationChannelName } from "@/db/schema";
import type { NotificationChannel, OutgoingMessage, SendResult } from "@/lib/notify/channel";

/**
 * The reminder job end to end against a real (throwaway) SQLite database, with
 * fake email and text channels standing in for Resend and Twilio.
 */

vi.mock("server-only", () => ({}));

// Must be set before the database module is imported.
const dir = mkdtempSync(join(tmpdir(), "goe-reminders-"));
process.env.DATABASE_URL = `file:${dir}/test.db`;
process.env.SESSION_SECRET = "unit-test-secret-unit-test-secret-0000";
process.env.APP_URL = "https://goe.example.app";

const { db } = await import("@/db");
const schema = await import("@/db/schema");
const { migrate } = await import("drizzle-orm/libsql/migrator");
const { runReminders, stopToken } = await import("./run");
type FakeChannel = NotificationChannel & { sent: OutgoingMessage[] };

// 08:05 UTC = 19:05 in Sydney (AEDT) on Sunday 29 Nov 2026.
const NOW = new Date("2026-11-29T08:05:00Z");

function fakeChannel(name: NotificationChannelName, results: SendResult[] = [], configured = true): FakeChannel {
  const sent: OutgoingMessage[] = [];
  return {
    name,
    sent,
    isConfigured: () => configured,
    send: async (message) => {
      sent.push(message);
      return results.shift() ?? { ok: true };
    },
  };
}

/** Email and text channels, both switched on unless said otherwise. */
function fakeChannels(opts: { email?: FakeChannel; sms?: FakeChannel } = {}) {
  return { email: opts.email ?? fakeChannel("email"), sms: opts.sms ?? fakeChannel("sms") };
}

async function setPrefs(athleteId: string, prefs: Partial<typeof schema.v3NotificationPrefs.$inferInsert>) {
  await db
    .insert(schema.v3NotificationPrefs)
    .values({ athleteId, updatedAt: Date.now(), ...prefs })
    .onConflictDoUpdate({ target: schema.v3NotificationPrefs.athleteId, set: prefs });
}

let alex: string;
let demo: string;
let blockId: string;
let categoryId: string;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(async () => {
  await db.delete(schema.v3Notifications);
  await db.delete(schema.v3NotificationPrefs);
  await db.delete(schema.v3SessionLogs);
  await db.delete(schema.v3Sessions);
  await db.delete(schema.v3Categories);
  await db.delete(schema.v3Blocks);
  await db.delete(schema.users);
  [{ id: alex }, { id: demo }] = await db
    .insert(schema.users)
    .values([
      { email: "alex@realmail.com", name: "Alex Morgan", role: "athlete", passwordHash: "x", timeZone: "Australia/Sydney", phone: "+61412345678" },
      { email: "demo@goe.test", name: "Demo Player", role: "athlete", passwordHash: "x", timeZone: "Australia/Sydney" },
    ])
    .returning({ id: schema.users.id });
  [{ id: blockId }] = await db
    .insert(schema.v3Blocks)
    .values({ athleteId: alex, name: "Pre-season", startDate: "2026-11-16", endDate: "2026-12-13" })
    .returning({ id: schema.v3Blocks.id });
  [{ id: categoryId }] = await db
    .insert(schema.v3Categories)
    .values({ blockId, position: 0, name: "Ball security" })
    .returning({ id: schema.v3Categories.id });
});

async function addSession(athleteId: string, endTime: string, extra: Partial<typeof schema.v3Sessions.$inferInsert> = {}) {
  const [row] = await db
    .insert(schema.v3Sessions)
    .values({ athleteId, date: "2026-11-29", startTime: "17:00", endTime, type: "training", ...extra })
    .returning({ id: schema.v3Sessions.id });
  return row.id;
}

describe("runReminders", () => {
  it("emails a reminder 15 minutes after a session ends, once only", async () => {
    const id = await addSession(alex, "18:30", { blockId, plannedCategoryIds: [categoryId], title: "Team practice" });
    await addSession(alex, "18:55"); // ended 10 minutes ago – not yet
    await addSession(alex, "20:00", { blockId }); // still going in Sydney
    const channels = fakeChannels();

    const first = await runReminders(NOW, channels);
    expect(first).toMatchObject({ emailConfigured: true, queued: 1, sent: 1, skipped: 0, failed: 0 });
    expect(channels.sms.sent).toHaveLength(0); // texts are off unless the player turns them on
    const [message] = channels.email.sent;
    expect(message.to).toBe("alex@realmail.com");
    expect(message.subject).toBe("How did your training session go, Alex?");
    expect(message.text).toBe(
      "Hey Alex, hope your training session (Team practice) went well today! Don't forget to log how many hours you spent on Ball security in this training block, and add anything else worth noting.",
    );
    expect(message.linkUrl).toBe(`https://goe.example.app/athlete/week/${id}`);
    expect(message.stopUrl).toBe(`https://goe.example.app/reminders/stop?a=${alex}&t=${await stopToken(alex)}&c=email`);

    // Five minutes later the 18:55 session has hit 15 minutes; the first isn't sent again.
    const later = await runReminders(new Date(NOW.getTime() + 5 * 60_000), channels);
    expect(later).toMatchObject({ queued: 1, sent: 1 });
    expect(channels.email.sent).toHaveLength(2);
    expect(await runReminders(new Date(NOW.getTime() + 6 * 60_000), channels)).toMatchObject({ queued: 0, sent: 0 });
  });

  it("texts as well when the player has turned texts on", async () => {
    await addSession(alex, "18:30", { blockId, plannedCategoryIds: [categoryId] });
    await setPrefs(alex, { smsOn: true });
    const channels = fakeChannels();
    expect(await runReminders(NOW, channels)).toMatchObject({ smsConfigured: true, queued: 2, sent: 2 });
    expect(channels.email.sent).toHaveLength(1);
    const [text] = channels.sms.sent;
    expect(text.to).toBe("+61412345678");
    expect(text.text).toBe(channels.email.sent[0].text);
    expect(text.stopUrl).toContain("&c=sms");
    const keys = (await db.query.v3Notifications.findMany()).map((n) => `${n.channel} ${n.dedupeKey.replace(/[0-9a-f-]{36}/, "<id>")}`).sort();
    expect(keys).toEqual(["email session:<id>", "sms session:<id>:sms"]);

    // Text only.
    await db.delete(schema.v3Notifications);
    await setPrefs(alex, { emailOn: false, smsOn: true });
    const textOnly = fakeChannels();
    expect(await runReminders(NOW, textOnly)).toMatchObject({ queued: 1, sent: 1 });
    expect(textOnly.email.sent).toHaveLength(0);
    expect(textOnly.sms.sent).toHaveLength(1);
  });

  it("doesn't remind about a session that's already logged, or when reminders are off", async () => {
    const logged = await addSession(alex, "18:00");
    await db.insert(schema.v3SessionLogs).values({ sessionId: logged, completed: true, loggedAt: Date.now() });
    expect(await runReminders(NOW, fakeChannels())).toMatchObject({ queued: 0 });

    await addSession(alex, "18:30");
    await setPrefs(alex, { mode: "off", smsOn: true });
    expect(await runReminders(NOW, fakeChannels())).toMatchObject({ queued: 0 });
    await setPrefs(alex, { mode: "per_session", emailOn: false, smsOn: false });
    expect(await runReminders(NOW, fakeChannels())).toMatchObject({ queued: 0 });
  });

  it("waits until 8pm for the end-of-day digest", async () => {
    await addSession(alex, "18:30");
    await setPrefs(alex, { mode: "daily_digest" });
    expect(await runReminders(NOW, fakeChannels())).toMatchObject({ queued: 0 }); // 7:05 pm

    const channels = fakeChannels();
    expect(await runReminders(new Date("2026-11-29T09:01:00Z"), channels)).toMatchObject({ queued: 1, sent: 1 }); // 8:01 pm
    expect(channels.email.sent[0].subject).toBe("Time to log today's training session, Alex");
  });

  it("never emails or texts demo accounts, and holds off while a channel isn't switched on", async () => {
    await addSession(demo, "18:30");
    await setPrefs(demo, { smsOn: true });
    await db.update(schema.users).set({ phone: "+61491570156" }).where(eq(schema.users.id, demo));
    const channels = fakeChannels();
    expect(await runReminders(NOW, channels)).toMatchObject({ queued: 2, sent: 0, skipped: 2 });
    expect(channels.email.sent).toHaveLength(0);
    expect(channels.sms.sent).toHaveLength(0);

    await db.delete(schema.v3Notifications);
    await addSession(alex, "18:30");
    await setPrefs(alex, { smsOn: true });
    const off = fakeChannels({ email: fakeChannel("email", [], false), sms: fakeChannel("sms", [], false) });
    expect(await runReminders(NOW, off)).toMatchObject({ emailConfigured: false, smsConfigured: false, sent: 0 });
    const alexRows = await db.query.v3Notifications.findMany({ where: eq(schema.v3Notifications.athleteId, alex) });
    expect(alexRows.map((r) => [r.channel, r.status, r.lastError?.split(" ")[0]]).sort()).toEqual([
      ["email", "skipped", "Email"],
      ["sms", "skipped", "Texts"],
    ]);
  });

  it("retries a temporary failure, and gives up after three tries", async () => {
    await addSession(alex, "18:30");
    const channels = fakeChannels({
      email: fakeChannel("email", [
        { ok: false, retryable: true, error: "Resend 503" },
        { ok: false, retryable: true, error: "Resend 503" },
        { ok: false, retryable: true, error: "Resend 503" },
      ]),
    });
    expect(await runReminders(NOW, channels)).toMatchObject({ queued: 1, sent: 0, failed: 0 });
    expect(await runReminders(NOW, channels)).toMatchObject({ queued: 0, sent: 0, failed: 0 });
    expect(await runReminders(NOW, channels)).toMatchObject({ queued: 0, sent: 0, failed: 1 });
    const [row] = await db.query.v3Notifications.findMany();
    expect(row).toMatchObject({ status: "failed", attempts: 3, lastError: "Resend 503" });
  });
});
