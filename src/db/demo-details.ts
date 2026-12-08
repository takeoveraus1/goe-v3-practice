/**
 * About me details for the demo players (made-up people – handles start with
 * "goedemo", links go to example.com, and the phone numbers are from the range
 * set aside for fiction). Tom, the brand-new player, has none yet.
 */
import { eq } from "drizzle-orm";
import { db } from "./index";
import { playerDetails, users } from "./schema";

function demoDetails(today: string) {
  const year = Number(today.slice(0, 4));
  return {
    "jordan@goe.test": {
      dateOfBirth: `${year - 18}-03-14`,
      basedIn: "Parramatta, NSW",
      heightCm: 188,
      hand: "right" as const,
      positions: ["pg", "sg"],
      school: "GOE Demo High School",
      schoolFinishYear: year,
      team: "U18 state league, NBL1 East development squad",
      instagram: "goedemo.jordan",
      xHandle: "goedemo_jordan",
      highlightsUrl: "https://example.com/highlights/jordan",
      guardianName: "Sam Ellis",
      guardianPhone: "+61491571266",
      guardianEmail: "sam.ellis@example.com",
    },
    "mia@goe.test": {
      dateOfBirth: `${year - 16}-09-02`,
      basedIn: "Box Hill, VIC",
      heightCm: 178,
      hand: "left" as const,
      positions: ["sf", "pf"],
      school: "GOE Demo Secondary College",
      schoolFinishYear: year + 2,
      team: "U18 Vic Country squad",
      instagram: "goedemo.mia",
      xHandle: null,
      highlightsUrl: null,
      guardianName: "Lin Chen",
      guardianPhone: "+61491572549",
      guardianEmail: "lin.chen@example.com",
    },
  };
}

/** Adds the demo details for demo players who don't have any. Never touches anyone else. */
export async function topUpDemoDetails(today: string): Promise<number> {
  let added = 0;
  for (const [email, details] of Object.entries(demoDetails(today))) {
    const user = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.email, email) });
    if (!user) continue;
    const existing = await db.query.playerDetails.findFirst({ columns: { athleteId: true }, where: eq(playerDetails.athleteId, user.id) });
    if (existing) continue;
    await db.insert(playerDetails).values({ athleteId: user.id, ...details, updatedAt: Date.now(), updatedBy: user.id });
    added++;
  }
  return added;
}
