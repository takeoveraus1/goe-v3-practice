import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/app-shell";
import { DEMO_ACCOUNTS } from "@/config/demo";
import { TIER_META, type Tier } from "@/config/tiers";
import { V3_VERSION_LABEL } from "@/config/v3";
import type { SessionUser } from "@/lib/auth/dal";
import { ClockCard } from "@/components/clock/clock-controls";
import { DeleteAccountForm } from "./delete-account-form";

/** Account details and "Delete my account", for players and coaches. */
export function AccountBody({ user, tier }: { user: SessionUser; tier: Tier | null }) {
  const demo = DEMO_ACCOUNTS.some((a) => a.email === user.email);
  const row = (label: string, value: string) => (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="text-sm font-medium text-ink">{value}</dd>
    </div>
  );
  return (
    <div className="max-w-2xl">
      <PageHeader eyebrow={V3_VERSION_LABEL} title="Account" />
      <Card className="mb-4">
        <CardHeader title="Your details" />
        <CardBody className="pt-2">
          <dl className="divide-y divide-line">
            {row("Name", user.name)}
            {row("Email", user.email)}
            {row("Account type", user.role === "coach" ? "Coach" : "Player")}
            {tier ? row("Plan", TIER_META[tier].name) : null}
          </dl>
          {user.role === "athlete" ? (
            <>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-sm text-ink-3">Date of birth, socials, school, team and a parent or guardian.</p>
                <ButtonLink href="/athlete/about" variant="secondary" size="sm">
                  About me
                </ButtonLink>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-sm text-ink-3">What your plan includes, and the other plans.</p>
                <ButtonLink href="/athlete/plan" variant="secondary" size="sm">
                  My plan
                </ButtonLink>
              </div>
            </>
          ) : null}
        </CardBody>
      </Card>

      <ClockCard />

      <section aria-label="Delete my account" className="rounded-2xl border border-bad/40 bg-surface">
        <CardHeader
          title="Delete my account"
          description={
            user.role === "coach"
              ? "Deletes your login for good. Players who signed up themselves stay on the platform with all their plans, but won't be linked to you any more. Players you added and manage yourself are deleted with your account."
              : "Deletes your login and everything in it for good: your profile and details, training blocks, check-ins, goals, schedule, session notes, reports, contacts list and files. This can't be undone."
          }
        />
        <CardBody>
          {demo ? <p className="text-sm text-ink-3">This is a demo account, so it can&apos;t be deleted – other people use it to try the app.</p> : <DeleteAccountForm />}
        </CardBody>
      </section>
    </div>
  );
}
