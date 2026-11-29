import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationChannel, OutgoingMessage, SendResult } from "@/lib/notify/channel";

/**
 * The reminder job end to end against a real (throwaway) SQLite database, with
 * a fake email channel standing in for Resend.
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

// 08:05 UTC = 19:05 in Sydney (AEDT) on Sunday 29 Nov 2026.
const NOW = new Date("2026-11-29T08:05:00Z");

function fakeChannel(results: SendResult[] = []): NotificationChannel & { sent: OutgoingMessage[] } {
  const sent: OutgoingMessage[] = [];
  return {
    name: "email",
    sent,
    isConfigured: () => true,
    send: async (message) => {
      sent.push(message);
      return results.shift() ?? { ok: true };
    },
  };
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
      { email: "alex@realmail.com", name: "Alex Morgan", role: "athlete", passwordHash: "x", timeZone: "Australia/Sydney" },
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
  it("emails a reminder once a session has finished, once only", async () => {
    const id = await addSession(alex, "18:30", { blockId, plannedCategoryIds: [categoryId], title: "Team practice" });
    await addSession(alex, "20:00", { blockId }); // still going in Sydney – not due yet
    const channel = fakeChannel();

    const first = await runReminders(NOW, channel);
    expect(first).toMatchObject({ emailConfigured: true, queued: 1, sent: 1, skipped: 0, failed: 0 });
    expect(channel.sent).toHaveLength(1);
    const [message] = channel.sent;
    expect(message.to).toBe("alex@realmail.com");
    expect(message.subject).toBe("How did your training session go, Alex?");
    expect(message.text).toBe(
      "Hey Alex, hope your training session (Team practice) went well today! Don't forget to log how many hours you spent on Ball security in this training block, and add anything else worth noting.",
    );
    expect(message.linkUrl).toBe(`https://goe.example.app/athlete/week/${id}`);
    expect(message.stopUrl).toBe(`https://goe.example.app/reminders/stop?a=${alex}&t=${await stopToken(alex)}`);

    const again = await runReminders(new Date(NOW.getTime() + 10 * 60_000), channel);
    expect(again).toMatchObject({ queued: 0, sent: 0 });
    expect(channel.sent).toHaveLength(1);
  });

  it("doesn't remind about a session that's already logged, or when reminders are off", async () => {
    const logged = await addSession(alex, "18:00");
    await db.insert(schema.v3SessionLogs).values({ sessionId: logged, completed: true, loggedAt: Date.now() });
    expect(await runReminders(NOW, fakeChannel())).toMatchObject({ queued: 0 });

    await addSession(alex, "18:30");
    await db.insert(schema.v3NotificationPrefs).values({ athleteId: alex, mode: "off", updatedAt: Date.now() });
    expect(await runReminders(NOW, fakeChannel())).toMatchObject({ queued: 0 });
  });

  it("waits until 8pm for the end-of-day digest", async () => {
    await addSession(alex, "18:30");
    await db.insert(schema.v3NotificationPrefs).values({ athleteId: alex, mode: "daily_digest", updatedAt: Date.now() });
    expect(await runReminders(NOW, fakeChannel())).toMatchObject({ queued: 0 }); // 7:05 pm

    const channel = fakeChannel();
    expect(await runReminders(new Date("2026-11-29T09:01:00Z"), channel)).toMatchObject({ queued: 1, sent: 1 }); // 8:01 pm
    expect(channel.sent[0].subject).toBe("Time to log today's training session, Alex");
  });

  it("never emails demo accounts, and holds off while email isn't switched on", async () => {
    await addSession(demo, "18:30");
    const channel = fakeChannel();
    expect(await runReminders(NOW, channel)).toMatchObject({ queued: 1, sent: 0, skipped: 1 });
    expect(channel.sent).toHaveLength(0);

    await addSession(alex, "18:30");
    const off = { ...fakeChannel(), isConfigured: () => false };
    expect(await runReminders(NOW, off)).toMatchObject({ emailConfigured: false, queued: 1, sent: 0, skipped: 1 });
    const rows = await db.query.v3Notifications.findMany();
    expect(rows.map((r) => r.status)).toEqual(["skipped", "skipped"]);
  });

  it("retries a temporary failure, and gives up after three tries", async () => {
    await addSession(alex, "18:30");
    const channel = fakeChannel([
      { ok: false, retryable: true, error: "Resend 503" },
      { ok: false, retryable: true, error: "Resend 503" },
      { ok: false, retryable: true, error: "Resend 503" },
    ]);
    expect(await runReminders(NOW, channel)).toMatchObject({ queued: 1, sent: 0, failed: 0 });
    expect(await runReminders(NOW, channel)).toMatchObject({ queued: 0, sent: 0, failed: 0 });
    expect(await runReminders(NOW, channel)).toMatchObject({ queued: 0, sent: 0, failed: 1 });
    const [row] = await db.query.v3Notifications.findMany();
    expect(row).toMatchObject({ status: "failed", attempts: 3, lastError: "Resend 503" });
  });
});
