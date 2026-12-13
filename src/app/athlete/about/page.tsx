import type { Metadata } from "next";
import { PlayerDetailsForm } from "@/components/details/details-form";
import { PhotoUpload } from "@/components/photo/photo-upload";
import { Card } from "@/components/ui/card";
import { getPhotoUrl } from "@/lib/photo-data";
import { PageHeader } from "@/components/shell/app-shell";
import { SavedNotice } from "@/components/v3/saved-notice";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireUser } from "@/lib/auth/dal";
import { EMPTY_DETAILS, detailsAreEmpty, missingDetails } from "@/lib/player-details";
import { getPlayerDetails } from "@/lib/player-details-data";
import { today } from "@/lib/today";

export const metadata: Metadata = { title: "About me" };

/**
 * Basic details. Players have to fill these in before they can use anything else:
 * new players land here straight after signing up, and every other player page
 * sends them back here until it's done (see requireAthlete).
 */
export default async function AboutMePage({ searchParams }: PageProps<"/athlete/about">) {
  const user = await requireUser("athlete");
  const [{ saved }, details, day, photo] = await Promise.all([searchParams, getPlayerDetails(user.id), today(), getPhotoUrl(user.id)]);
  const required = missingDetails(details, day).length > 0;
  const title = !required ? "About me" : detailsAreEmpty(details) ? `Welcome, ${user.name.split(" ")[0]}! Tell us about you` : "Finish your details";
  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={V3_VERSION_LABEL}
        title={title}
        description={
          required
            ? "We need these before you get started, so your consultant can get to know you. It takes about two minutes, and you can change it any time from your account."
            : "Your basic details. Your consultant can see these."
        }
      />
      <SavedNotice saved={saved} />
      <Card className="mb-4 p-5">
        <h2 className="mb-4 text-base font-semibold">Profile photo</h2>
        <PhotoUpload name={user.name} src={photo} />
      </Card>
      <PlayerDetailsForm defaults={details ?? EMPTY_DETAILS} cancelHref="/athlete" welcome={required} />
    </div>
  );
}
