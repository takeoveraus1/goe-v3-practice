import { ChevronLeft, Info, Mail, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { MobileNumberForm } from "@/components/schedule/small-forms";
import { Card } from "@/components/ui/card";
import { REMINDER_DELAY_MINUTES } from "@/config/schedule";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAthlete } from "@/lib/auth/dal";
import { emailChannel } from "@/lib/notify/email";
import { smsChannel } from "@/lib/notify/sms";
import { formatPhone } from "@/lib/phone";
import { isDemoAddress } from "@/lib/reminders/run";
import { planGate } from "@/components/tiers/not-in-plan";

export const metadata: Metadata = { title: "Reminders" };

/** How session reminders work. Players can't turn them off; they can only keep their mobile number up to date. */
export default async function RemindersPage() {
  const user = await requireAthlete();
  const blocked = await planGate(user.id, "reminders");
  if (blocked) return blocked;
  const row = await db.query.users.findFirst({ columns: { timeZone: true, phone: true }, where: eq(users.id, user.id) });
  const notOn = [!emailChannel.isConfigured() ? "email" : null, !smsChannel.isConfigured() ? "texts" : null].filter(Boolean);

  return (
    <div className="max-w-2xl">
      <Link href="/athlete/week" className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        Back to this week
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">Reminders</h1>
      <p className="mt-1 mb-6 text-sm text-ink-3">
        If you haven&apos;t logged a session {REMINDER_DELAY_MINUTES} minutes after it ends, you&apos;ll get a reminder to log your hours and anything worth
        noting – by email and by text.
      </p>

      <Card className="divide-y divide-line">
        <div className="flex items-center gap-3 px-5 py-4">
          <Mail className="size-5 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-medium">Email</p>
            <p className="truncate text-sm text-ink-3">{user.email}</p>
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="mb-3 flex items-center gap-3">
            <MessageSquareText className="size-5 shrink-0 text-accent" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-medium">Text message</p>
              <p className="text-sm text-ink-3">{row?.phone ? formatPhone(row.phone) : "Add your mobile number below."}</p>
            </div>
          </div>
          <MobileNumberForm phone={row?.phone ? formatPhone(row.phone) : null} />
        </div>
      </Card>

      <div className="mt-4 space-y-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
        <p className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          <span>
            Reminders go out in your own time zone
            {row?.timeZone ? (
              <>
                {" "}
                (<span className="text-ink">{row.timeZone.replaceAll("_", " ")}</span>)
              </>
            ) : null}
            . Log a session before then and you won&apos;t get one.
          </span>
        </p>
        {isDemoAddress(user.email) ? <p className="text-ink-3">This is a demo account, so nothing is actually sent to it.</p> : null}
        {notOn.length ? <p className="text-ink-3">Sending {notOn.join(" and ")} isn&apos;t switched on for this practice app yet.</p> : null}
      </div>
    </div>
  );
}
