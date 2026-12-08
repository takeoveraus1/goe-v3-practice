import type { Metadata } from "next";
import { PlayerDetailsForm } from "@/components/details/details-form";
import { PageHeader } from "@/components/shell/app-shell";
import { SavedNotice } from "@/components/v3/saved-notice";
import { V3_VERSION_LABEL } from "@/config/v3";
import { requireAthlete } from "@/lib/auth/dal";
import { EMPTY_DETAILS } from "@/lib/player-details";
import { getPlayerDetails } from "@/lib/player-details-data";

export const metadata: Metadata = { title: "About me" };

/** Basic details. New players land here straight after signing up (?welcome=1). */
export default async function AboutMePage({ searchParams }: PageProps<"/athlete/about">) {
  const user = await requireAthlete();
  const [{ welcome, saved }, details] = await Promise.all([searchParams, getPlayerDetails(user.id)]);
  const isWelcome = welcome === "1";
  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={V3_VERSION_LABEL}
        title={isWelcome ? `Welcome, ${user.name.split(" ")[0]}! Tell us about you` : "About me"}
        description={
          isWelcome
            ? "A few basics so your consultant can get to know you. Everything is optional, it takes about two minutes, and you can change it any time from your account."
            : "Your basic details. Your consultant can see these. Everything is optional."
        }
      />
      <SavedNotice saved={saved} />
      <PlayerDetailsForm defaults={details ?? EMPTY_DETAILS} cancelHref="/athlete" welcome={isWelcome} />
    </div>
  );
}
