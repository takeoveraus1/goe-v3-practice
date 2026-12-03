import { PhoneCall } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { formatDate, relativeDay } from "@/lib/dates";
import type { EndOfBlockCall } from "@/lib/calls";

/**
 * Self-directed players get a 20-minute call with their consultant after each block to go
 * through the end-of-block report and set up the next block.
 */
export function EndOfBlockCallCard({ call, today, reportHref }: { call: EndOfBlockCall; today: string; reportHref: string }) {
  const { block } = call;
  const when = `${relativeDay(block.endDate, today)} (${formatDate(block.endDate, { weekday: "short", day: "numeric", month: "short" })})`;
  return (
    <section aria-label="End-of-block call" className="mb-4 rounded-2xl border border-accent/40 bg-accent-soft/40 p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <PhoneCall className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{call.phase === "due" ? "Time for your end-of-block call" : "Your end-of-block call is coming up"}</h2>
          <p className="mt-1 text-sm text-ink-2">
            {call.phase === "due" ? (
              <>
                <span className="font-medium text-ink">{block.name}</span> finished {when}. Your 20-minute call with your consultant is where you go through your end-of-block
                report together and set up the next block.
              </>
            ) : (
              <>
                <span className="font-medium text-ink">{block.name}</span> finishes {when}. After that you get a 20-minute call with your consultant to go through your
                end-of-block report and set up the next block.
              </>
            )}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <ButtonLink href={reportHref} size="sm" variant={call.phase === "due" ? "primary" : "secondary"}>
              {call.phase === "due" ? "Open your end-of-block report" : "See your report so far"}
            </ButtonLink>
            <p className="text-xs text-ink-3">
              On GOE Directed, your consultant reviews your blocks with you every fortnight.{" "}
              <Link href="/athlete/plan" className="font-medium text-practice hover:underline">
                See plans
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
