import { ArrowRight, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/shell/app-shell";
import { TierCard } from "@/components/tiers/tier-card";
import { EVERY_CLIENT, PATHWAYS, TIERS, TIER_META, UPGRADE_NUDGES, formatPrice } from "@/config/tiers";
import { V3_VERSION_LABEL } from "@/config/v3";
import { db } from "@/db";
import { athleteProfiles } from "@/db/schema";
import { requireAthlete } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "My plan" };

export default async function MyPlanPage() {
  const user = await requireAthlete();
  const profile = await db.query.athleteProfiles.findFirst({
    columns: { tier: true, coachId: true },
    where: eq(athleteProfiles.userId, user.id),
  });
  const tier = profile?.tier ?? "free";
  const coach = profile?.coachId ? await db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, profile.coachId!) }) : null;

  return (
    <>
      <PageHeader
        eyebrow={V3_VERSION_LABEL}
        title="My plan"
        description={`You're on ${TIER_META[tier].name} (${formatPrice(tier)}). Every plan runs in 4-week blocks. Prices are in AUD and include GST.`}
      />

      <section className="mb-6 flex items-start gap-3 rounded-2xl bg-accent-fill p-5 text-on-accent" aria-label="Every GOE client">
        <UserRound className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">{EVERY_CLIENT.title}</p>
          <p className="mt-1 text-sm text-on-accent/80">{EVERY_CLIENT.detail}</p>
          <p className="mt-2 text-xs font-medium text-on-accent/90">{EVERY_CLIENT.rollOut}</p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {TIERS.map((t) => (
          <TierCard key={t} tier={t} current={t === tier} nextStep={UPGRADE_NUDGES[tier]?.to === t} />
        ))}
      </div>

      <div className="mt-6 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
        <p className="font-medium text-ink">Want to change your plan?</p>
        <p className="mt-1">
          {coach ? (
            <>
              Just ask <span className="font-medium text-ink">{coach.name}</span> – your plan can be changed straight away, and the new features turn on as
              soon as it is.
            </>
          ) : (
            "Link your coach first (on your dashboard), then ask them to change it – the new features turn on straight away."
          )}
        </p>
        <p className="mt-2 text-xs text-ink-3">Payments aren&apos;t set up in this practice app yet, so nobody is charged.</p>
      </div>

      <section className="mt-8" aria-label="GOE pathways">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">Where it can lead · GOE pathways</p>
        <ol className="mt-2 grid gap-2 sm:grid-cols-3">
          {PATHWAYS.map((p, i) => (
            <li key={p.name} className="relative rounded-xl border border-line bg-surface px-4 py-3">
              <p className="font-semibold">{p.name}</p>
              <p className="text-xs text-ink-3">{p.detail}</p>
              {i < PATHWAYS.length - 1 ? <ArrowRight className="absolute -right-3 top-1/2 hidden size-4 -translate-y-1/2 text-ink-3 sm:block" aria-hidden /> : null}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
