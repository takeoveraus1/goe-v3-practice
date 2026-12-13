/**
 * About me details for the demo players (made-up people – handles start with
 * "goedemo", links go to example.com, and the phone numbers are from the range
 * set aside for fiction). Players have to fill these in before they can use the
 * platform, so every demo player has a full set.
 */
import { eq } from "drizzle-orm";
import { db } from "./index";
import { playerDetails, users } from "./schema";

type DemoDetails = Omit<typeof playerDetails.$inferInsert, "athleteId" | "updatedAt" | "updatedBy">;

function demoDetails(today: string): Record<string, DemoDetails> {
  const year = Number(today.slice(0, 4));
  return {
    "jordan@goe.test": {
      dateOfBirth: `${year - 18}-03-14`,
      basedIn: "Parramatta, NSW",
      heightCm: 188,
      weightKg: 84,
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
      weightKg: 70,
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
    "tom@goe.test": {
      dateOfBirth: `${year - 17}-06-21`,
      basedIn: "Penrith, NSW",
      heightCm: 198,
      hand: "right" as const,
      positions: ["pf", "c"],
      school: "GOE Demo College",
      schoolFinishYear: year + 1,
      team: "U18 club side (GOE demo)",
      instagram: null,
      xHandle: null,
      highlightsUrl: null,
      guardianName: "Ada Okafor",
      guardianPhone: "+61491573120",
      guardianEmail: "ada.okafor@example.com",
    },
  };
}

/**
 * Adds the demo details for demo players who don't have any, and fills in any
 * blanks for ones who do (so no demo player is stuck on About me). What's
 * already there is kept. Never touches anyone else.
 */
export async function topUpDemoDetails(today: string): Promise<number> {
  let changed = 0;
  for (const [email, details] of Object.entries(demoDetails(today))) {
    const user = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.email, email) });
    if (!user) continue;
    const existing = await db.query.playerDetails.findFirst({ where: eq(playerDetails.athleteId, user.id) });
    if (!existing) {
      await db.insert(playerDetails).values({ athleteId: user.id, ...details, updatedAt: Date.now(), updatedBy: user.id });
      changed++;
      continue;
    }
    const blanks: Record<string, unknown> = {};
    for (const key of Object.keys(details) as (keyof DemoDetails)[]) {
      const now = existing[key];
      const isBlank = Array.isArray(now) ? now.length === 0 : now === null || now === undefined || now === "";
      if (isBlank && details[key] != null) blanks[key] = details[key];
    }
    if (Object.keys(blanks).length) {
      await db.update(playerDetails).set({ ...blanks, updatedAt: Date.now() }).where(eq(playerDetails.athleteId, user.id));
      changed++;
    }
  }
  return changed;
}
