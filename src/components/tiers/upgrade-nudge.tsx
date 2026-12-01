import { Sparkles, X } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { hideNudge } from "@/app/actions/nudges";
import { UPGRADE_NUDGES, type Tier } from "@/config/tiers";

/**
 * One quiet line suggesting the next plan up, with "See plans" and a way to
 * hide it for a while. Renders nothing on GOE Directed, or once hidden.
 */
export async function UpgradeNudge({ tier, place }: { tier: Tier; place: "dashboard" | "report" }) {
  const nudge = UPGRADE_NUDGES[tier];
  const text = nudge?.[place];
  if (!nudge || !text) return null;
  const id = `${tier}:${place}`;
  if ((await cookies()).get(`goe_nudge_${tier}_${place}`)) return null;
  return (
    <aside aria-label="Plan suggestion" className="mt-6 flex items-start gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3">
      <Sparkles className="mt-0.5 size-4 shrink-0 text-practice" aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-ink-2">
        {text}{" "}
        <Link href="/athlete/plan" className="whitespace-nowrap font-medium text-practice hover:underline">
          See plans
        </Link>
      </p>
      <form action={hideNudge}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" aria-label="Not now" title="Not now" className="-m-1 rounded-md p-1 text-ink-3 hover:bg-surface-2 hover:text-ink">
          <X className="size-4" aria-hidden />
        </button>
      </form>
    </aside>
  );
}
