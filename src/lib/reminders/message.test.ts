import { describe, expect, it } from "vitest";
import { dailyDigest, joinNames, sessionReminder } from "./message";

const today = "2026-11-29";

describe("reminder wording", () => {
  it("follows the coach's wording for a session", () => {
    const msg = sessionReminder("Jordan", { date: today, startTime: "06:30", type: "workout", title: null, categoryNames: ["Ball security", "Catch & shoot"] }, today);
    expect(msg.text).toBe(
      "Hey Jordan, hope your workout went well today! Don't forget to log how many hours you spent on Ball security and Catch & shoot in this training block, and add anything else worth noting.",
    );
    expect(msg.subject).toBe("How did your workout go, Jordan?");
  });

  it("says game for games, names the session, and handles yesterday", () => {
    const msg = sessionReminder("Mia", { date: "2026-11-28", startTime: "10:00", type: "game", title: "vs Eastside", categoryNames: ["Attacking closeouts"] }, today);
    expect(msg.text.startsWith("Hey Mia, hope your game (vs Eastside) went well yesterday!")).toBe(true);
  });

  it("falls back to 'each of your focus areas' when there are none", () => {
    const msg = sessionReminder("Tom", { date: today, startTime: "17:00", type: "training", title: null, categoryNames: [] }, today);
    expect(msg.text).toBe(
      "Hey Tom, hope your training session went well today! Don't forget to log how many hours you spent on each of your focus areas, and add anything else worth noting.",
    );
  });

  it("lists every session in an end-of-day digest", () => {
    const msg = dailyDigest(
      "Jordan",
      [
        { date: today, startTime: "06:30", type: "workout", title: "Workout A", categoryNames: ["Ball security"] },
        { date: today, startTime: "17:00", type: "training", title: null, categoryNames: ["Communication", "Ball security"] },
      ],
      today,
    );
    expect(msg.subject).toBe("Time to log today's 2 sessions, Jordan");
    expect(msg.text).toBe(
      "Hey Jordan, hope your sessions went well today! You've got 2 to log: your workout (Workout A) at 6:30 am and your training session at 5:00 pm. Don't forget to log how many hours you spent on Ball security and Communication in this training block, and add anything else worth noting.",
    );
  });

  it("joins names naturally", () => {
    expect(joinNames(["a"])).toBe("a");
    expect(joinNames(["a", "b", "c"])).toBe("a, b and c");
    expect(joinNames(["a", "a"])).toBe("a");
  });
});
