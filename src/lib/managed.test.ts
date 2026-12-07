import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { describe, expect, it, vi } from "vitest";
import { FEATURES, hasFeature } from "@/config/tiers";
import { MANAGED_TIER, isManagedEmail, managedEmail, shownEmail } from "./managed";

vi.mock("server-only", () => ({}));
const { isDemoAddress } = await import("./reminders/run");

describe("managed player emails", () => {
  it("makes a unique, undeliverable address per player", () => {
    const a = managedEmail("abc");
    expect(a).toBe("managed-abc@players.goe.invalid");
    expect(managedEmail("def")).not.toBe(a);
    expect(isManagedEmail(a)).toBe(true);
    expect(isManagedEmail(a.toUpperCase())).toBe(true);
  });

  it("never treats a real address as managed", () => {
    expect(isManagedEmail("jordan@gmail.com")).toBe(false);
    expect(isManagedEmail("players.goe.invalid@gmail.com")).toBe(false);
  });

  it("hides the made-up address", () => {
    expect(shownEmail(managedEmail("abc"))).toBeNull();
    expect(shownEmail("jordan@gmail.com")).toBe("jordan@gmail.com");
  });

  it("is never emailed or texted, even if a reminder slipped through", () => {
    expect(isDemoAddress(managedEmail("abc"))).toBe(true);
  });
});

describe("managed player access", () => {
  it("gives players a consultant manages everything on the platform", () => {
    for (const feature of FEATURES) expect(hasFeature(MANAGED_TIER, feature)).toBe(true);
  });

  it("moves managed players already added onto full access, and leaves everyone else alone", async () => {
    const client = createClient({ url: ":memory:" });
    await client.execute("create table athlete_profiles (user_id text primary key, tier text not null, managed integer not null default false)");
    await client.execute("insert into athlete_profiles values ('managed-free', 'free', 1), ('managed-self', 'self_directed', 1), ('mia', 'free', 0)");
    await client.executeMultiple(readFileSync("drizzle/0008_managed_full_access.sql", "utf8"));
    const rows = (await client.execute("select user_id, tier from athlete_profiles order by user_id")).rows.map((r) => [r.user_id, r.tier]);
    expect(rows).toEqual([
      ["managed-free", MANAGED_TIER],
      ["managed-self", MANAGED_TIER],
      ["mia", "free"],
    ]);
    client.close();
  });
});
