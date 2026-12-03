/**
 * Keeps the demo players' plans "live": their blocks, check-ins, sessions and
 * goals are re-made relative to today. Only the demo accounts are touched –
 * their logins, plans (tiers) and coach links stay as they are.
 */
import { eq, inArray } from "drizzle-orm";
import { seedDemoPlans } from "./demo-plans";
import { seedDemoSchedules } from "./demo-schedule";
import { db } from "./index";
import { users, v3Blocks, v3Goals, v3GoalSteps } from "./schema";
import { wipeAthletePlan } from "./wipe-athlete";

const DEMO_PLAYERS = ["jordan@goe.test", "mia@goe.test", "tom@goe.test"];

export async function refreshDemoPlayers(today: string): Promise<number> {
  const demo = await db.query.users.findMany({ columns: { id: true }, where: inArray(users.email, DEMO_PLAYERS) });
  if (!demo.length) return 0;
  await db.transaction(async (tx) => {
    for (const d of demo) await wipeAthletePlan(tx, d.id);
  });
  await seedDemoPlans(today);
  await seedDemoSchedules(today);
  return demo.length;
}

/** The demo is out of date once Jordan's pre-season block isn't the one running today. */
export async function isDemoStale(today: string): Promise<boolean> {
  const jordan = await db.query.users.findFirst({ columns: { id: true }, where: eq(users.email, "jordan@goe.test") });
  if (!jordan) return false;
  const blocks = await db.query.v3Blocks.findMany({ columns: { name: true, startDate: true, endDate: true }, where: eq(v3Blocks.athleteId, jordan.id) });
  const pre = blocks.find((b) => b.name === "Pre-season: run the team");
  return !pre || today < pre.startDate || today > pre.endDate;
}

/** Demo action steps that named a real person now say "my consultant". Demo players only. */
export async function renameDemoConsultantSteps(): Promise<void> {
  const demo = await db.query.users.findMany({ columns: { id: true }, where: inArray(users.email, DEMO_PLAYERS) });
  if (!demo.length) return;
  const goals = await db.query.v3Goals.findMany({ columns: { id: true }, where: inArray(v3Goals.athleteId, demo.map((d) => d.id)) });
  if (!goals.length) return;
  const steps = await db.query.v3GoalSteps.findMany({ columns: { id: true, text: true }, where: inArray(v3GoalSteps.goalId, goals.map((g) => g.id)) });
  for (const s of steps) {
    const text = s.text.replace(/\bwith (Hesh|Sam)\b/g, "with my consultant");
    if (text !== s.text) await db.update(v3GoalSteps).set({ text }).where(eq(v3GoalSteps.id, s.id));
  }
}
