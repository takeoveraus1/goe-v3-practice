import { BellOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StopRemindersForm } from "@/components/schedule/small-forms";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Stop reminders" };

/**
 * Opened from the "stop" link in a reminder email or text. Works without
 * logging in or the access code; the link is signed for one player. Nothing
 * changes until the button is pressed (link scanners only ever GET).
 */
const COPY = {
  email: { title: "Stop reminder emails?", body: "You won't get any more emails reminding you to log your sessions.", button: "Stop reminder emails" },
  sms: { title: "Stop reminder texts?", body: "You won't get any more texts reminding you to log your sessions.", button: "Stop reminder texts" },
  all: { title: "Stop all reminders?", body: "You won't get any more reminders to log your sessions.", button: "Stop all reminders" },
} as const;

export default async function StopRemindersPage({ searchParams }: PageProps<"/reminders/stop">) {
  const { a, t, c } = await searchParams;
  const valid = typeof a === "string" && typeof t === "string" && a.length > 0 && t.length > 0;
  const channel = c === "email" || c === "sms" ? c : null;
  const copy = COPY[channel ?? "all"];
  return (
    <Card className="p-6 sm:p-8">
      <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
        <BellOff className="size-5" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold">{copy.title}</h1>
      <p className="mt-1 mb-5 text-sm text-ink-3">{copy.body} You can turn them back on any time in the app.</p>
      {valid ? (
        <StopRemindersForm athleteId={a} token={t} channel={channel} label={copy.button} />
      ) : (
        <p className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">This link isn&apos;t complete. You can turn reminders off in the app instead.</p>
      )}
      <p className="mt-5 text-center text-sm text-ink-3">
        <Link href="/login" className="text-accent hover:underline">
          Open the app
        </Link>
      </p>
    </Card>
  );
}
