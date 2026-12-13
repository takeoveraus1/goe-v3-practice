import type { Metadata } from "next";
import { PlayerDetailsForm } from "@/components/details/details-form";
import { PlayerDetailsView } from "@/components/details/details-view";
import { PhotoUpload } from "@/components/photo/photo-upload";
import { Card } from "@/components/ui/card";
import { getPhotoUrl } from "@/lib/photo-data";
import { SavedNotice } from "@/components/v3/saved-notice";
import { db } from "@/db";
import { requireCoachOfAthlete } from "@/lib/auth/dal";
import { EMPTY_DETAILS } from "@/lib/player-details";
import { getPlayerDetails } from "@/lib/player-details-data";
import { today } from "@/lib/today";

export const metadata: Metadata = { title: "About" };

/** The player's basic details. The consultant fills them in for players they manage; anyone else's are read-only. */
export default async function CoachAboutPage({ params, searchParams }: PageProps<"/coach/athletes/[athleteId]/about">) {
  const { athleteId } = await params;
  const { profile } = await requireCoachOfAthlete(athleteId);
  const [{ saved }, details, day, player, photo] = await Promise.all([
    searchParams,
    getPlayerDetails(athleteId),
    today(),
    db.query.users.findFirst({ columns: { name: true }, where: (u, { eq }) => eq(u.id, athleteId) }),
    getPhotoUrl(athleteId),
  ]);
  const base = `/coach/athletes/${athleteId}`;
  return (
    <div className="max-w-3xl">
      <SavedNotice saved={saved} />
      {profile.managed ? (
        <>
          <p className="mb-4 text-sm text-ink-3">Basic details for this player. Everything is optional.</p>
          <Card className="mb-4 p-5">
            <h2 className="mb-4 text-base font-semibold">Profile photo</h2>
            <PhotoUpload name={player?.name ?? "This player"} src={photo} athleteId={athleteId} forConsultant />
          </Card>
          <PlayerDetailsForm defaults={details ?? EMPTY_DETAILS} cancelHref={base} athleteId={athleteId} forConsultant />
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-3">The player adds and updates these themselves.</p>
          <PlayerDetailsView details={details} today={day} playerName={player?.name ?? "This player"} />
        </>
      )}
    </div>
  );
}
