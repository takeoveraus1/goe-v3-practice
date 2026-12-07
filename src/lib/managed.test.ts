import { describe, expect, it, vi } from "vitest";
import { isManagedEmail, managedEmail, shownEmail } from "./managed";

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
