import { createHash, timingSafeEqual } from "node:crypto";
import { runReminders } from "@/lib/reminders/run";

/**
 * The reminder job. A scheduler calls this every 5–10 minutes:
 *   GET /api/cron/reminders  with header  Authorization: Bearer <CRON_SECRET>
 * (or ?key=<CRON_SECRET> for schedulers that can't set headers).
 * Each call is safe to repeat: a reminder is only ever sent once.
 */
function matches(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "Reminders aren't set up: CRON_SECRET is missing." }, { status: 503 });
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : (new URL(request.url).searchParams.get("key") ?? "");
  if (!given || !matches(given, secret)) return Response.json({ error: "Not allowed." }, { status: 401 });
  const summary = await runReminders();
  return Response.json(summary);
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
