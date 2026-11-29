import { BellRing, ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ReminderModeForm } from "@/components/schedule/small-forms";
import { Card } from "@/components/ui/card";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAthlete } from "@/lib/auth/dal";
import { emailChannel } from "@/lib/notify/email";
import { isDemoAddress } from "@/lib/reminders/run";
import { getReminderMode } from "@/lib/schedule/data";

export const metadata: Metadata = { title: "Reminders" };

export default async function RemindersPage() {
  const user = await requireAthlete();
  const [mode, row] = await Promise.all([
    getReminderMode(user.id),
    db.query.users.findFirst({ columns: { timeZone: true }, where: eq(users.id, user.id) }),
  ]);
  const demo = isDemoAddress(user.email);
  const emailOn = emailChannel.isConfigured();

  return (
    <div className="max-w-2xl">
      <Link href="/athlete/week" className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        Back to this week
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">Reminders</h1>
      <p className="mt-1 text-sm text-ink-3">
        When a session finishes and you haven&apos;t logged it, we&apos;ll send you a quick reminder to log your hours and anything worth noting.
      </p>

      <Card className="mt-6 p-5">
        <ReminderModeForm mode={mode} />
      </Card>

      <div className="mt-4 space-y-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
        <p className="flex items-start gap-2">
          <BellRing className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          <span>
            Reminders go by email to <strong className="font-medium text-ink">{user.email}</strong>, in your own time zone
            {row?.timeZone ? (
              <>
                {" "}
                (<span className="text-ink">{row.timeZone.replaceAll("_", " ")}</span>)
              </>
            ) : null}
            . Each email has a link to stop them.
          </span>
        </p>
        {demo ? <p className="text-ink-3">This is a demo account, so no real emails are sent to it.</p> : null}
        {!emailOn ? <p className="text-ink-3">Email sending isn&apos;t switched on for this practice app yet – your choice is saved and will apply once it is.</p> : null}
      </div>
    </div>
  );
}
