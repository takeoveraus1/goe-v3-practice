import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/** Deleting accounts, against a throwaway database loaded with the demo data. */

vi.mock("server-only", () => ({}));

const dir = mkdtempSync(join(tmpdir(), "goe-account-"));
process.env.DATABASE_URL = `file:${dir}/test.db`;
process.env.SESSION_SECRET = "unit-test-secret-unit-test-secret-0000";

const { db } = await import("@/db");
const { migrate } = await import("drizzle-orm/libsql/migrator");
const { seedDemoData } = await import("@/db/demo-data");
const { deleteAccount } = await import("./account");

const ATHLETE_TABLES = [
  ["athlete_profiles", "user_id"],
  ["v3_profiles", "athlete_id"],
  ["v3_blocks", "athlete_id"],
  ["v3_check_ins", "athlete_id"],
  ["v3_goals", "athlete_id"],
  ["v3_milestones", "athlete_id"],
  ["v3_sessions", "athlete_id"],
  ["v3_notifications", "athlete_id"],
  ["player_details", "athlete_id"],
  ["player_files", "athlete_id"],
  ["player_contacts", "athlete_id"],
] as const;

async function count(sql: string, ...args: string[]): Promise<number> {
  return Number((await db.$client.execute({ sql, args })).rows[0][0]);
}
const idOf = async (email: string) => String((await db.$client.execute({ sql: "select id from users where email = ?", args: [email] })).rows[0]?.[0] ?? "");

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seedDemoData("2026-12-01");
}, 60_000);

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("deleteAccount", () => {
  it("removes a player and everything of theirs, and nobody else's", async () => {
    const jordan = await idOf("jordan@goe.test");
    const mia = await idOf("mia@goe.test");
    expect(await count("select count(*) from v3_sessions where athlete_id = ?", jordan)).toBeGreaterThan(0);
    const miaBefore = await count("select count(*) from v3_sessions where athlete_id = ?", mia);
    // Their About me details (from the demo data) and an uploaded contacts list.
    expect(await count("select count(*) from player_details where athlete_id = ?", jordan)).toBe(1);
    const fileId = crypto.randomUUID();
    await db.$client.execute({
      sql: "insert into player_files (id, athlete_id, name, content_type, size, data, uploaded_by) values (?, ?, 'contacts.csv', 'text/csv', 4, ?, ?)",
      args: [fileId, jordan, new Uint8Array([110, 97, 109, 101]), jordan],
    });
    // Their contacts list (the demo one, plus one that came from that file).
    expect(await count("select count(*) from player_contacts where athlete_id = ?", jordan)).toBe(6);
    await db.$client.execute({
      sql: "insert into player_contacts (id, athlete_id, name, source_file_id, created_by) values (?, ?, 'From the file', ?, ?)",
      args: [crypto.randomUUID(), jordan, fileId, jordan],
    });

    await deleteAccount(jordan);

    expect(await count("select count(*) from users where id = ?", jordan)).toBe(0);
    for (const [table, column] of ATHLETE_TABLES) expect(await count(`select count(*) from ${table} where ${column} = ?`, jordan), table).toBe(0);
    // Nothing left hanging off the deleted rows.
    expect(await count("select count(*) from v3_categories where block_id not in (select id from v3_blocks)")).toBe(0);
    expect(await count("select count(*) from v3_check_in_trends where check_in_id not in (select id from v3_check_ins)")).toBe(0);
    expect(await count("select count(*) from v3_goal_steps where goal_id not in (select id from v3_goals)")).toBe(0);
    expect(await count("select count(*) from v3_session_logs where session_id not in (select id from v3_sessions)")).toBe(0);
    expect(await count("select count(*) from v3_session_hours where session_id not in (select id from v3_sessions)")).toBe(0);
    // Mia is untouched.
    expect(await count("select count(*) from v3_sessions where athlete_id = ?", mia)).toBe(miaBefore);
  });

  it("deleting a coach keeps their players, just unlinked – but removes the players they managed themselves", async () => {
    const coach = await idOf("coach@goe.test");
    const mia = await idOf("mia@goe.test");
    // A player the coach added with no login of their own, with something in their plan.
    const managed = crypto.randomUUID();
    await db.$client.execute({
      sql: "insert into users (id, email, name, password_hash, role) values (?, ?, 'Casey Managed', 'x', 'athlete')",
      args: [managed, `managed-${managed}@players.goe.invalid`],
    });
    await db.$client.execute({ sql: "insert into athlete_profiles (user_id, coach_id, tier, managed) values (?, ?, 'goe_directed', 1)", args: [managed, coach] });
    await db.$client.execute({ sql: "insert into v3_milestones (id, athlete_id, date, title) values (?, ?, '2027-03-01', 'Trials')", args: [crypto.randomUUID(), managed] });
    await db.$client.execute({ sql: "insert into player_contacts (id, athlete_id, name, created_by) values (?, ?, 'Their coach', ?)", args: [crypto.randomUUID(), managed, coach] });
    // Something the coach added to one of their own players' lists stays, without their name on it.
    const onMias = crypto.randomUUID();
    await db.$client.execute({ sql: "insert into player_contacts (id, athlete_id, name, created_by, updated_by) values (?, ?, 'A scout', ?, ?)", args: [onMias, mia, coach, coach] });

    await deleteAccount(coach);
    expect(await count("select count(*) from users where id = ?", coach)).toBe(0);
    expect(await count("select count(*) from users where id = ?", mia)).toBe(1);
    expect(await count("select count(*) from athlete_profiles where coach_id is not null")).toBe(0);
    expect(await count("select count(*) from athlete_profiles where user_id = ?", mia)).toBe(1);
    expect(await count("select count(*) from users where id = ?", managed)).toBe(0);
    for (const [table, column] of ATHLETE_TABLES) expect(await count(`select count(*) from ${table} where ${column} = ?`, managed), table).toBe(0);
    expect(await count("select count(*) from player_contacts where id = ? and created_by is null and updated_by is null", onMias)).toBe(1);
  });
});
