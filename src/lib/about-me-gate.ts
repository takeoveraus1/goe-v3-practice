import "server-only";
import { cache } from "react";
import { missingDetails } from "./player-details";
import { getPlayerDetails } from "./player-details-data";
import { today } from "./today";

/** True while a player still has About me details to fill in. They can't use the rest of the platform until they do. */
export const aboutMeIncomplete = cache(async (athleteId: string): Promise<boolean> => {
  const [details, day] = await Promise.all([getPlayerDetails(athleteId), today()]);
  return missingDetails(details, day).length > 0;
});
