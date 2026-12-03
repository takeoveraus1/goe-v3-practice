import { FastForward, RotateCcw } from "lucide-react";
import { moveClock } from "@/app/actions/clock";
import { resetDemoPlayers } from "@/app/actions/demo";
import { isDemoMode } from "@/config/demo";
import { formatDate } from "@/lib/dates";
import { clockOffsetDays, today } from "@/lib/today";

const btn = "inline-flex items-center gap-1 rounded-md border border-warn/40 px-2 py-1 text-xs font-medium text-warn hover:bg-warn-soft";

function StepButtons({ steps }: { steps: Array<[number, string]> }) {
  return (
    <>
      {steps.map(([days, label]) => (
        <form key={days} action={moveClock}>
          <input type="hidden" name="days" value={days} />
          <button type="submit" className={btn}>
            <FastForward className="size-3" aria-hidden />
            {label}
          </button>
        </form>
      ))}
    </>
  );
}

/** A bar on every page while fast-forward is on, so nobody forgets the dates are pretend. */
export async function ClockBanner() {
  const offset = await clockOffsetDays();
  if (!offset) return null;
  const day = await today();
  return (
    <div role="status" aria-label="Fast-forward" className="border-b border-warn/40 bg-warn-soft">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 text-xs sm:px-6 sm:text-sm lg:px-10">
        <p className="mr-auto text-warn">
          <strong className="font-semibold">Fast-forward is on.</strong> The app thinks today is{" "}
          <strong className="font-semibold">{formatDate(day, { weekday: "long", day: "numeric", month: "long" })}</strong> ({offset} day
          {offset === 1 ? "" : "s"} ahead).
        </p>
        <StepButtons
          steps={[
            [1, "+1 day"],
            [7, "+1 week"],
          ]}
        />
        <form action={moveClock}>
          <input type="hidden" name="reset" value="1" />
          <button type="submit" className={btn}>
            <RotateCcw className="size-3" aria-hidden />
            Back to today
          </button>
        </form>
      </div>
    </div>
  );
}

/** On the Account page: start fast-forwarding (practice/demo mode only). */
export async function ClockCard() {
  if (!isDemoMode()) return null;
  const offset = await clockOffsetDays();
  return (
    <section aria-label="Fast-forward time" className="mb-4 rounded-2xl border border-warn/40 bg-surface p-5">
      <h2 className="font-semibold">Fast-forward time (for testing)</h2>
      <p className="mt-1 text-sm text-ink-3">
        Jump ahead to run a whole block in a few days and see the end-of-block report. It only changes this browser, and anything you add while
        fast-forwarded is saved with those future dates. {offset ? `You're ${offset} day${offset === 1 ? "" : "s"} ahead now.` : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <StepButtons
          steps={[
            [1, "+1 day"],
            [7, "+1 week"],
            [28, "+4 weeks"],
          ]}
        />
        {offset ? (
          <form action={moveClock}>
            <input type="hidden" name="reset" value="1" />
            <button type="submit" className={btn}>
              <RotateCcw className="size-3" aria-hidden />
              Back to today
            </button>
          </form>
        ) : null}
      </div>
      <div className="mt-4 border-t border-line pt-4">
        <p className="text-sm text-ink-3">
          Made a mess? Start the demo players (Jordan, Mia and Tom) again with fresh plans around the date the app thinks it is. Your own accounts
          aren&apos;t touched.
        </p>
        <form action={resetDemoPlayers} className="mt-2">
          <button type="submit" className={btn}>
            <RotateCcw className="size-3" aria-hidden />
            Reset demo players
          </button>
        </form>
      </div>
    </section>
  );
}
