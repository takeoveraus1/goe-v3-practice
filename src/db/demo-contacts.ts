/**
 * A contacts list for Jordan, the demo GOE Directed player (made-up people –
 * emails at example.com/.org, US numbers from the 555-01xx range and Australian
 * ones from the range set aside for fiction). Mia and Tom start with none.
 */
import { count, eq } from "drizzle-orm";
import { addDays } from "../lib/dates";
import { db } from "./index";
import { playerContacts, users } from "./schema";

function demoContacts(today: string) {
  return [
    {
      name: "Jamie Example",
      role: "Head coach",
      organization: "Harbour City College",
      level: "NCAA D2",
      email: "jamie.example@example.com",
      phone: "+1 555 010 0142",
      social: "@coachjamie_demo",
      howMet: "Saw me at the summer showcase",
      lastContact: addDays(today, -12),
      nextStep: "Send updated highlights after the next game",
      notes: null,
    },
    {
      name: "Riley Sample",
      role: "Assistant coach",
      organization: "Westside Community College",
      level: "JUCO",
      email: "riley.sample@example.org",
      phone: null,
      social: null,
      howMet: "Emailed after state trials",
      lastContact: addDays(today, -30),
      nextStep: "Follow up in January",
      notes: null,
    },
    {
      name: "Morgan Demo",
      role: "Scout",
      organization: "Example Scouting Network",
      level: null,
      email: "morgan@example.com",
      phone: "0491 570 156",
      social: null,
      howMet: "Met at state trials",
      lastContact: addDays(today, -5),
      nextStep: "Send my game schedule",
      notes: null,
    },
    {
      name: "Taylor Placeholder",
      role: "Skills coach",
      organization: "GOE Demo Academy",
      level: null,
      email: null,
      phone: "0491 570 737",
      social: null,
      howMet: "My shooting coach",
      lastContact: addDays(today, -2),
      nextStep: null,
      notes: "Tuesday and Thursday sessions.",
    },
    {
      name: "Casey Fictional",
      role: "Head coach",
      organization: "Parramatta Demo Wildcats",
      level: "NBL1 East",
      email: "casey@example.com",
      phone: "0491 573 087",
      social: null,
      howMet: null,
      lastContact: null,
      nextStep: "Ask about a development squad spot",
      notes: null,
    },
    {
      name: "Recruiting office",
      role: null,
      organization: "Lakeside Demo University",
      level: "NCAA D1",
      email: "recruiting@example.org",
      phone: null,
      social: null,
      howMet: null,
      lastContact: null,
      nextStep: null,
      notes: "General inbox – send a short intro and a highlights link.",
    },
  ];
}

/**
 * Adds Jordan's demo contacts – only while nobody has any contacts at all (so
 * the first time contacts lists exist, and never again once they're in use).
 */
export async function topUpDemoContacts(today: string): Promise<number> {
  const [{ n }] = await db.select({ n: count() }).from(playerContacts);
  if (n > 0) return 0;
  const jordan = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.email, "jordan@goe.test") });
  if (!jordan) return 0;
  const rows = demoContacts(today).map((c) => ({ ...c, athleteId: jordan.id, createdBy: jordan.id }));
  await db.insert(playerContacts).values(rows);
  return rows.length;
}
