import { IdCard } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HAND_NAME, positionsLabel } from "@/config/player-details";
import { formatDate } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { ageOn, detailsAreEmpty, instagramUrl, xUrl, type PlayerDetailsValues } from "@/lib/player-details";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="min-w-0 break-words text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-practice hover:underline">
      {children}
    </a>
  );
}

const notSet = <span className="font-normal text-ink-3">Not added</span>;

/** A player's About me details, read-only. */
export function PlayerDetailsView({ details, today, playerName }: { details: PlayerDetailsValues | null; today: string; playerName: string }) {
  if (!details || detailsAreEmpty(details)) {
    return (
      <Card className="p-5">
        <p className="text-sm text-ink-3">{playerName.split(" ")[0]} hasn&apos;t added their details yet – date of birth, socials, school and team.</p>
      </Card>
    );
  }
  const d = details;
  const hasGuardian = d.guardianName || d.guardianPhone || d.guardianEmail;
  return (
    <div className="space-y-4">
      <Card className="px-5 py-2">
        <dl className="divide-y divide-line">
          <Row label="Date of birth">
            {d.dateOfBirth ? (
              <>
                {formatDate(d.dateOfBirth, { day: "numeric", month: "long", year: "numeric" })}
                <span className="font-normal text-ink-3"> · age {ageOn(d.dateOfBirth, today)}</span>
              </>
            ) : (
              notSet
            )}
          </Row>
          <Row label="Based in">{d.basedIn ?? notSet}</Row>
          <Row label="Position(s)">{d.positions.length ? positionsLabel(d.positions) : notSet}</Row>
          <Row label="Height">{d.heightCm ? `${d.heightCm} cm` : notSet}</Row>
          <Row label="Dominant hand">{d.hand ? HAND_NAME[d.hand] : notSet}</Row>
          <Row label="School">
            {d.school || d.schoolFinishYear ? (
              <>
                {d.school ?? "School not added"}
                {d.schoolFinishYear ? <span className="font-normal text-ink-3"> · class of {d.schoolFinishYear}</span> : null}
              </>
            ) : (
              notSet
            )}
          </Row>
          <Row label="Club or team(s)">{d.team ?? notSet}</Row>
          <Row label="Instagram">{d.instagram ? <Out href={instagramUrl(d.instagram)}>@{d.instagram}</Out> : notSet}</Row>
          <Row label="X (Twitter)">{d.xHandle ? <Out href={xUrl(d.xHandle)}>@{d.xHandle}</Out> : notSet}</Row>
          <Row label="Highlights video">{d.highlightsUrl ? <Out href={d.highlightsUrl}>{d.highlightsUrl.replace(/^https?:\/\/(www\.)?/, "")}</Out> : notSet}</Row>
        </dl>
      </Card>
      <Card className="px-5 py-2">
        <h2 className="pt-3 text-sm font-semibold">Parent or guardian</h2>
        {hasGuardian ? (
          <dl className="divide-y divide-line">
            <Row label="Name">{d.guardianName ?? notSet}</Row>
            <Row label="Mobile">{d.guardianPhone ? <a className="text-practice hover:underline" href={`tel:${d.guardianPhone}`}>{formatPhone(d.guardianPhone)}</a> : notSet}</Row>
            <Row label="Email">{d.guardianEmail ? <a className="text-practice hover:underline" href={`mailto:${d.guardianEmail}`}>{d.guardianEmail}</a> : notSet}</Row>
          </dl>
        ) : (
          <p className="pb-3 pt-1 text-sm text-ink-3">Not added.</p>
        )}
      </Card>
    </div>
  );
}

/** On the player's dashboard until they've added their details. */
export function DetailsPrompt() {
  return (
    <Card className="mb-4 border-accent/40 p-5">
      <p className="flex items-center gap-2 font-medium">
        <IdCard className="size-4 text-accent" aria-hidden />
        Tell us about you
      </p>
      <p className="mt-1 mb-3 text-sm text-ink-3">Your date of birth, socials, school and team help your consultant get to know you. It takes about two minutes.</p>
      <ButtonLink href="/athlete/about" size="sm">
        Add my details
      </ButtonLink>
    </Card>
  );
}
