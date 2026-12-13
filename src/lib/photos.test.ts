import { describe, expect, it } from "vitest";
import { isJpeg, photoUrl } from "./photos";

describe("profile photos", () => {
  it("only takes JPEG files", () => {
    expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe(true);
    expect(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe(false); // PNG
    expect(isJpeg(new TextEncoder().encode("<svg onload=alert(1)>"))).toBe(false);
    expect(isJpeg(new Uint8Array())).toBe(false);
  });

  it("gives each new photo its own address", () => {
    expect(photoUrl("abc", 1)).toBe("/api/photos/abc?v=1");
    expect(photoUrl("abc", 2)).not.toBe(photoUrl("abc", 1));
  });
});
