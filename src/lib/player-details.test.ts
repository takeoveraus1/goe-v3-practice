import { describe, expect, it } from "vitest";
import { ageOn, detailsAreEmpty, EMPTY_DETAILS, missingDetails, parseDetailsForm, parseHandle } from "./player-details";

const form = (fields: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const one of [v].flat()) fd.append(k, one);
  return fd;
};
const TODAY = "2026-12-08";

describe("social handles", () => {
  it("reads a handle however it's typed", () => {
    expect(parseHandle("instagram", "@mia.chen")).toBe("mia.chen");
    expect(parseHandle("instagram", "  mia.chen ")).toBe("mia.chen");
    expect(parseHandle("instagram", "https://www.instagram.com/mia.chen/?hl=en")).toBe("mia.chen");
    expect(parseHandle("instagram", "instagram.com/mia.chen")).toBe("mia.chen");
    expect(parseHandle("x", "@mia_chen")).toBe("mia_chen");
    expect(parseHandle("x", "https://x.com/mia_chen")).toBe("mia_chen");
    expect(parseHandle("x", "https://twitter.com/mia_chen/status/1")).toBe("mia_chen");
  });

  it("blank is fine; things that can't be handles aren't", () => {
    expect(parseHandle("instagram", "")).toBeNull();
    expect(parseHandle("instagram", "mia chen")).toBeUndefined();
    expect(parseHandle("x", "mia.chen")).toBeUndefined(); // no full stops on X
    expect(parseHandle("x", "a_very_long_handle_indeed")).toBeUndefined(); // over 15
    expect(parseHandle("instagram", "https://evil.example/mia")).toBeUndefined();
  });
});

describe("age", () => {
  it("counts whole years, birthday included", () => {
    expect(ageOn("2010-12-08", TODAY)).toBe(16);
    expect(ageOn("2010-12-09", TODAY)).toBe(15);
    expect(ageOn("2008-03-14", TODAY)).toBe(18);
  });
});

describe("the About me form", () => {
  it("saves a full set of details, tidied up", () => {
    const result = parseDetailsForm(
      form({
        dateOfBirth: "2010-03-14",
        basedIn: " Parramatta, NSW ",
        heightCm: "188",
        weightKg: "84",
        hand: "right",
        positions: ["pg", "sg", "pg"],
        school: "Demo High",
        schoolFinishYear: "2028",
        team: "U18 state league",
        instagram: "@jordan.demo",
        xHandle: "https://x.com/jordan_demo",
        highlightsUrl: "youtu.be/abc123",
        guardianName: "Sam Ellis",
        guardianPhone: "0491 571 266",
        guardianEmail: " Sam@Example.com ",
      }),
      TODAY,
    );
    expect(result).toEqual({
      ok: true,
      values: {
        dateOfBirth: "2010-03-14",
        basedIn: "Parramatta, NSW",
        heightCm: 188,
        weightKg: 84,
        hand: "right",
        positions: ["pg", "sg"],
        school: "Demo High",
        schoolFinishYear: 2028,
        team: "U18 state league",
        instagram: "jordan.demo",
        xHandle: "jordan_demo",
        highlightsUrl: "https://youtu.be/abc123",
        guardianName: "Sam Ellis",
        guardianPhone: "+61491571266",
        guardianEmail: "sam@example.com",
      },
    });
  });

  it("everything is optional for a consultant filling it in for a player they manage", () => {
    const result = parseDetailsForm(form({}), TODAY);
    expect(result).toEqual({ ok: true, values: EMPTY_DETAILS });
    if (result.ok) expect(detailsAreEmpty(result.values)).toBe(true);
  });

  it("points at each thing that's wrong", () => {
    const result = parseDetailsForm(
      form({
        dateOfBirth: "2027-01-01",
        heightCm: "6.2",
        weightKg: "840",
        hand: "both",
        positions: ["goalie"],
        instagram: "not a handle",
        xHandle: "has.dots",
        highlightsUrl: "not a link",
        guardianPhone: "call me",
        guardianEmail: "nope",
      }),
      TODAY,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual(
      ["dateOfBirth", "guardianEmail", "guardianPhone", "hand", "heightCm", "highlightsUrl", "instagram", "positions", "weightKg", "xHandle"].sort(),
    );
    expect(result.fieldErrors.dateOfBirth).toBe("The date of birth has to be in the past.");
  });

  it("catches a mistyped birth year", () => {
    const result = parseDetailsForm(form({ dateOfBirth: "2025-01-01" }), TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors.dateOfBirth).toBe("Check the year – that doesn't look right.");
  });
});

describe("what a player has to fill in", () => {
  const adult = {
    ...EMPTY_DETAILS,
    dateOfBirth: "2000-05-01",
    basedIn: "Parramatta, NSW",
    heightCm: 190,
    hand: "right" as const,
    positions: ["sg"],
    team: "NBL1 East",
  };

  it("an adult needs the basics and a team – socials, school and a guardian are optional", () => {
    expect(missingDetails(adult, TODAY)).toEqual([]);
    expect(missingDetails({ ...adult, positions: [], team: null }, TODAY)).toEqual(["positions", "team"]);
  });

  it("an under-18 also needs their school and a parent or guardian", () => {
    const teen = { ...adult, dateOfBirth: "2010-05-01" };
    expect(missingDetails(teen, TODAY)).toEqual(["school", "schoolFinishYear", "guardianName", "guardianPhone", "guardianEmail"]);
    const done = { ...teen, school: "Demo High", schoolFinishYear: 2028, guardianName: "Sam Ellis", guardianPhone: "+61491571266", guardianEmail: "sam@example.com" };
    expect(missingDetails(done, TODAY)).toEqual([]);
  });

  it("with nothing filled in, everything is asked for", () => {
    expect(missingDetails(null, TODAY)).toHaveLength(11);
  });

  it("a player saving the form gets told what's missing", () => {
    const result = parseDetailsForm(form({ dateOfBirth: "2010-05-01", positions: ["pg"], instagram: "" }), TODAY, { required: true });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual(
      ["basedIn", "heightCm", "hand", "team", "school", "schoolFinishYear", "guardianName", "guardianPhone", "guardianEmail"].sort(),
    );
    expect(result.fieldErrors.team).toBe("Enter your current club or team.");
    expect(result.fieldErrors.guardianPhone).toBe("Needed for players under 18.");
  });

  it("a wrong date of birth is pointed out once, not twice", () => {
    const result = parseDetailsForm(form({ dateOfBirth: "2027-01-01" }), TODAY, { required: true });
    if (result.ok) throw new Error("should fail");
    expect(result.fieldErrors.dateOfBirth).toBe("The date of birth has to be in the past.");
  });

  it("a complete adult saves fine", () => {
    const result = parseDetailsForm(
      form({ dateOfBirth: "2000-05-01", basedIn: "Parramatta, NSW", heightCm: "190", hand: "right", positions: ["sg"], team: "NBL1 East" }),
      TODAY,
      { required: true },
    );
    expect(result.ok).toBe(true);
  });
});
