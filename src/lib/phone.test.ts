import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "./phone";

describe("mobile numbers", () => {
  it("reads Australian numbers the way people type them", () => {
    expect(normalizePhone("0412 345 678")).toBe("+61412345678");
    expect(normalizePhone("0412-345-678")).toBe("+61412345678");
    expect(normalizePhone("(04) 1234 5678")).toBe("+61412345678");
    expect(normalizePhone("412345678")).toBe("+61412345678");
    expect(normalizePhone("+61 412 345 678")).toBe("+61412345678");
    expect(normalizePhone("+61 0412 345 678")).toBe("+61412345678");
    expect(normalizePhone("0061 412 345 678")).toBe("+61412345678");
  });

  it("accepts international numbers with a +", () => {
    expect(normalizePhone("+64 21 123 4567")).toBe("+64211234567");
    expect(normalizePhone("+1 (415) 555-0134")).toBe("+14155550134");
  });

  it("rejects anything that isn't a phone number", () => {
    for (const bad of ["", "   ", "hello", "0412 345", "04123456789", "+61 412 345 67", "+0412345678", "04+12345678", "++61412345678", "12345"]) {
      expect(normalizePhone(bad), bad).toBeNull();
    }
  });

  it("shows Australian mobiles in the usual groups", () => {
    expect(formatPhone("+61412345678")).toBe("+61 412 345 678");
    expect(formatPhone("+64211234567")).toBe("+64211234567");
  });
});
