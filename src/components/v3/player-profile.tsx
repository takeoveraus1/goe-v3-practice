import Link from "next/link";
import type { ReactNode } from "react";
import { PlayerPhoto } from "@/components/photo/player-photo";
import { ButtonLink } from "@/components/ui/button";
import { HAND_NAME, positionsLabel } from "@/config/player-details";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { ageOn, detailsAreEmpty, instagramUrl, xUrl, type PlayerDetailsValues } from "@/lib/player-details";

/**
 * The Player Profile card at the top of the dashboard: photo, the key numbers
 * (height, weight, position, hand) as tiles, then the rest of About me.
 * Everything here comes from About me and the profile photo – change the
 * layout freely, the data stays the same.
 */

export interface PlayerProfileData {
  name: string;
  details: PlayerDetailsValues | null;
  /** The photo's address, or null for initials. */
  photo: string | null;
  /** Where About me is edited, or null when the viewer can't change it. */
  editHref: string | null;
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-xl bg-surface-2/70 px-3 py-2.5">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className={cn("mt-0.5 font-semibold tabular", value ? "text-ink" : "text-sm font-normal text-ink-3")}>{value ?? "Not added"}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2 sm:grid-cols-[9rem_1fr] sm:gap-3">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-ink">{children}</dd>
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

export function PlayerProfileCard({ profile, today, you }: { profile: PlayerProfileData; today: string; you: boolean }) {
  const { name, photo, editHref } = profile;
  const d = profile.details;
  const empty = !d || detailsAreEmpty(d);
  const age = d?.dateOfBirth ? ageOn(d.dateOfBirth, today) : null;
  const subtitle = [d?.positions.length ? positionsLabel(d.positions) : null, d?.team, d?.basedIn].filter(Boolean).join(" · ");
  const socials = [
    d?.instagram ? { key: "ig", node: <Out href={instagramUrl(d.instagram)}>Instagram @{d.instagram}</Out> } : null,
    d?.xHandle ? { key: "x", node: <Out href={xUrl(d.xHandle)}>X @{d.xHandle}</Out> } : null,
    d?.highlightsUrl ? { key: "hl", node: <Out href={d.highlightsUrl}>Highlights video</Out> } : null,
  ].filter((s) => s !== null);
  const hasGuardian = Boolean(d?.guardianName || d?.guardianPhone || d?.guardianEmail);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <PlayerPhoto name={name} src={photo} className="size-20 text-xl sm:size-24 sm:text-2xl" alt={photo ? `Profile photo of ${name}` : ""} />
        <div className="min-w-0">
          <p className="text-xl font-semibold leading-tight tracking-tight">{name}</p>
          {subtitle ? <p className="mt-1 text-sm text-ink-2">{subtitle}</p> : null}
          {age !== null ? <p className="mt-0.5 text-sm text-ink-3">Age {age}</p> : null}
          {!photo && editHref ? (
            <Link href={editHref} className="mt-1 inline-block text-xs font-medium text-practice hover:underline">
              Add a photo
            </Link>
          ) : null}
        </div>
      </div>

      {empty ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-3">
            {you ? "Add your height, position, team and the rest of your details." : `${name.split(" ")[0]} hasn't added their details yet – height, position, team and the rest.`}
          </p>
          {editHref ? (
            <ButtonLink href={editHref} size="sm">
              Add details
            </ButtonLink>
          ) : null}
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Height" value={d.heightCm ? `${d.heightCm} cm` : null} />
            <Stat label="Weight" value={d.weightKg ? `${d.weightKg} kg` : null} />
            <Stat label="Position" value={d.positions.length ? positionsLabel(d.positions) : null} />
            <Stat label="Dominant hand" value={d.hand ? HAND_NAME[d.hand] : null} />
          </dl>
          <dl className="grid gap-x-8 divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
            <Row label="Date of birth">{d.dateOfBirth ? formatDate(d.dateOfBirth, { day: "numeric", month: "long", year: "numeric" }) : <span className="text-ink-3">Not added</span>}</Row>
            <Row label="Based in">{d.basedIn ?? <span className="text-ink-3">Not added</span>}</Row>
            <Row label="Club or team(s)">{d.team ?? <span className="text-ink-3">Not added</span>}</Row>
            <Row label="School">
              {d.school || d.schoolFinishYear ? (
                <>
                  {d.school ?? "School not added"}
                  {d.schoolFinishYear ? <span className="text-ink-3"> · class of {d.schoolFinishYear}</span> : null}
                </>
              ) : (
                <span className="text-ink-3">Not added</span>
              )}
            </Row>
            {socials.length ? (
              <Row label="Socials and video">
                <span className="flex flex-wrap gap-x-4 gap-y-1">
                  {socials.map((s) => (
                    <span key={s.key}>{s.node}</span>
                  ))}
                </span>
              </Row>
            ) : null}
            {hasGuardian ? (
              <Row label="Parent or guardian">
                {[d.guardianName].filter(Boolean)}
                {d.guardianPhone ? (
                  <>
                    {d.guardianName ? " · " : null}
                    <a className="text-practice hover:underline" href={`tel:${d.guardianPhone}`}>
                      {formatPhone(d.guardianPhone)}
                    </a>
                  </>
                ) : null}
                {d.guardianEmail ? (
                  <>
                    {d.guardianName || d.guardianPhone ? " · " : null}
                    <a className="text-practice hover:underline" href={`mailto:${d.guardianEmail}`}>
                      {d.guardianEmail}
                    </a>
                  </>
                ) : null}
              </Row>
            ) : null}
          </dl>
        </>
      )}
    </div>
  );
}
