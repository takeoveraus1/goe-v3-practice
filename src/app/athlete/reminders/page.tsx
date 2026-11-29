import { ChevronLeft, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ReminderSettingsForm } from "@/components/schedule/small-forms";
import { REMINDER_DELAY_MINUTES } from "@/config/schedule";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAthlete } from "@/lib/auth/dal";
import { emailChannel } from "@/lib/notify/email";
import { smsChannel } from "@/lib/notify/sms";
import { formatPhone } from "@/lib/phone";
import { isDemoAddress } from "@/lib/reminders/run";
import { getReminderPrefs } from "@/lib/schedule/data";

export const metadata: Metadata = { title: "Reminders" };

export default async function RemindersPage() {
  const user = await requireAthlete();
  const [prefs, row] = await Promise.all([
    getReminderPrefs(user.id),
    db.query.users.findFirst({ columns: { timeZone: true, phone: true }, where: eq(users.id, user.id) }),
  ]);
  const notOn = [!emailChannel.isConfigured() ? "email" : null, !smsChannel.isConfigured() ? "texts" : null].filter(Boolean);

  return (
    <div className="max-w-2xl">
      <Link href="/athlete/week" className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden />
        Back to this week
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">Reminders</h1>
      <p className="mt-1 mb-6 text-sm text-ink-3">
        If you haven&apos;t logged a session {REMINDER_DELAY_MINUTES} minutes after it ends, we&apos;ll remind you to log your hours and anything worth noting.
      </p>

      <ReminderSettingsForm
        mode={prefs.mode}
        emailOn={prefs.emailOn}
        smsOn={prefs.smsOn}
        email={user.email}
        phone={row?.phone ? formatPhone(row.phone) : null}
      />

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
            . Every email and text has a link to stop them.
          </span>
        </p>
        {isDemoAddress(user.email) ? <p className="text-ink-3">This is a demo account, so nothing is actually sent to it.</p> : null}
        {notOn.length ? (
          <p className="text-ink-3">
            Sending {notOn.join(" and ")} isn&apos;t switched on for this practice app yet – your choices are saved and will apply once it is.
          </p>
        ) : null}
      </div>
    </div>
  );
}
