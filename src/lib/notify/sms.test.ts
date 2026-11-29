import { afterEach, describe, expect, it, vi } from "vitest";
import { renderSms, smsSegments, toGsm7 } from "./sms-text";

vi.mock("server-only", () => ({}));

describe("text message wording", () => {
  it("swaps smart punctuation for plain characters so a text stays cheap", () => {
    expect(toGsm7("Communication – calling every screen")).toBe("Communication - calling every screen");
    expect(toGsm7("Don’t forget… “the press”")).toBe("Don't forget... \"the press\"");
    expect(toGsm7("Café session 💪")).toBe("Café session ");
    expect(toGsm7("José and Zoë")).toBe("José and Zoe"); // é is in the SMS alphabet, ë isn't
  });

  it("counts segments the way carriers bill them", () => {
    expect(smsSegments("a".repeat(160))).toBe(1);
    expect(smsSegments("a".repeat(161))).toBe(2);
    expect(smsSegments("a".repeat(306))).toBe(2);
    expect(smsSegments("a".repeat(307))).toBe(3);
    expect(smsSegments("€".repeat(80))).toBe(1); // extended characters count twice
    expect(smsSegments("–".repeat(70))).toBe(1); // one en dash: 70 per segment
    expect(smsSegments("–".repeat(71))).toBe(2);
  });

  it("puts the reminder, the log link and the stop link in one plain-alphabet text", () => {
    const base = "https://goe-v3-practice.vercel.app";
    const message = {
      linkUrl: `${base}/athlete/week/4b0e3f7a-6a51-4c5d-9a3e-2f1c9b7d8e60`,
      stopUrl: `${base}/reminders/stop?a=7c9e6679-7425-40de-944b-e07fc1f90ae7&t=0123456789abcdef&c=sms`,
    };
    const typical = renderSms({
      ...message,
      text: "Hey Jordan, hope your workout went well today! Don't forget to log how many hours you spent on Catch & shoot rhythm in this training block, and add anything else worth noting.",
    });
    expect(typical).toContain("\nLog it: https://goe-v3-practice.vercel.app/athlete/week/");
    expect(typical).toContain("\nStop texts: https://");
    expect(smsSegments(typical)).toBe(3);

    // Two long focus-area names make it a 4-segment text – but never a UCS-2 one.
    const long = renderSms({
      ...message,
      text: "Hey Jordan, hope your game (vs Bulleen Boomers) went well today! Don't forget to log how many hours you spent on Ball security under pressure and Communication – calling every screen in this training block, and add anything else worth noting.",
    });
    expect(long).toContain("Communication - calling every screen");
    expect(smsSegments(long)).toBe(4);
  });
});

describe("Twilio channel", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllGlobals();
  });

  async function channel() {
    return (await import("./sms")).smsChannel;
  }

  it("is off until the Twilio account details are set", async () => {
    delete process.env.TWILIO_ACCOUNT_SID;
    const sms = await channel();
    expect(sms.isConfigured()).toBe(false);
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secret" });
    expect(sms.isConfigured()).toBe(false);
    process.env.TWILIO_FROM = "GOE";
    expect(sms.isConfigured()).toBe(true);
  });

  it("sends the text through Twilio's API", async () => {
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secret", TWILIO_FROM: "+61400000000" });
    delete process.env.TWILIO_MESSAGING_SERVICE_SID;
    const fetchMock = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await (await channel()).send({
      to: "+61412345678",
      toName: "Jordan",
      subject: "unused for texts",
      text: "Hey Jordan",
      linkUrl: "https://example.app/athlete/week/s1",
      linkLabel: "Log this session",
      stopUrl: "https://example.app/reminders/stop?a=u1&t=x&c=sms",
    });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from("AC123:secret").toString("base64")}`);
    const body = init.body as URLSearchParams;
    expect(body.get("To")).toBe("+61412345678");
    expect(body.get("From")).toBe("+61400000000");
    expect(body.get("Body")).toBe("Hey Jordan\nLog it: https://example.app/athlete/week/s1\nStop texts: https://example.app/reminders/stop?a=u1&t=x&c=sms");
  });

  it("retries Twilio outages but not a bad or opted-out number", async () => {
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secret", TWILIO_FROM: "GOE" });
    const message = { to: "+61412345678", toName: "J", subject: "", text: "Hi", linkUrl: null, linkLabel: "", stopUrl: "https://x/stop" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response("busy", { status: 503 })));
    expect(await (await channel()).send(message)).toMatchObject({ ok: false, retryable: true });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ code: 21211, message: "Invalid 'To' Phone Number" }), { status: 400 })));
    expect(await (await channel()).send(message)).toMatchObject({ ok: false, retryable: false, error: expect.stringContaining("(21211)") });
  });
});
