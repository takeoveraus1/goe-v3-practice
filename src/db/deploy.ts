/**
 * Runs before `next build`. On a hosted database it applies migrations and, when
 * DEMO_MODE=true, loads the demo data into an empty database (never overwrites).
 * With a local SQLite file it does nothing – use `npm run db:setup` locally.
 */
import "dotenv/config";
import { migrate } from "drizzle-orm/libsql/migrator";
import { DEFAULT_TIMEZONE } from "../config/app";
import { isDemoMode } from "../config/demo";
import { todayIn } from "../lib/dates";
import { databaseConfig } from "./config";
import { db } from "./index";
import { isDatabaseEmpty, seedDemoData } from "./demo-data";
import { and, eq, inArray } from "drizzle-orm";
import { alignBlocksToWeeks } from "./align-blocks";
import { isDemoStale, refreshDemoPlayers, renameDemoConsultantSteps } from "./demo-refresh";
import { users } from "./schema";
import { topUpDemoPressingStages, topUpDemoRoadmaps } from "./demo-plans";
import { seedDemoSchedules, topUpDemoPhones } from "./demo-schedule";
import { topUpDemoContacts } from "./demo-contacts";
import { topUpDemoDetails } from "./demo-details";

async function main() {
  const config = databaseConfig();
  if (!config.isConfigured) {
    console.warn(
      "⚠ No hosted database connected yet. The site will show setup instructions until one is " +
        "(Vercel → Storage → connect Turso, then redeploy).",
    );
    return;
  }
  if (!config.isRemote) {
    console.log("Local database – skipping deploy migrations (run `npm run db:setup` instead).");
    return;
  }

  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("✓ Hosted database migrated.");
  const aligned = await alignBlocksToWeeks();
  if (aligned) console.log(`✓ Moved ${aligned} training block(s) to run Monday–Sunday.`);

  if (isDemoMode()) {
    if (await isDatabaseEmpty()) {
      const today = todayIn(process.env.APP_TIMEZONE || DEFAULT_TIMEZONE);
      await seedDemoData(today);
      console.log(`✓ Demo data loaded (today = ${today}).`);
    } else {
      console.log("Database already has accounts – leaving the data as it is.");
      // Demo athletes loaded before the Player Roadmap existed get its demo aim (never overwrites).
      const updated = await topUpDemoRoadmaps(todayIn(process.env.APP_TIMEZONE || DEFAULT_TIMEZONE));
      if (updated) console.log(`✓ Added the Player Roadmap aim to ${updated} demo athlete(s).`);
      // Demo roadmaps loaded before stages could be marked get their most pressing stage (never overwrites).
      const pressing = await topUpDemoPressingStages();
      if (pressing) console.log(`✓ Marked the most pressing roadmap stage for ${pressing} demo athlete(s).`);
      // Demo athletes loaded before the weekly schedule existed get a demo week (only if they have no sessions).
      const scheduled = await seedDemoSchedules(todayIn(process.env.APP_TIMEZONE || DEFAULT_TIMEZONE));
      if (scheduled) console.log(`✓ Added a demo weekly schedule for ${scheduled} demo athlete(s).`);
      const phones = await topUpDemoPhones();
      if (phones) console.log(`✓ Added a demo mobile number for ${phones} demo athlete(s).`);
      // Demo athletes loaded before About me existed get their demo details (never overwrites).
      const details = await topUpDemoDetails(todayIn(process.env.APP_TIMEZONE || DEFAULT_TIMEZONE));
      if (details) console.log(`✓ Added About me details for ${details} demo athlete(s).`);
      // The first time contacts lists exist, Jordan gets a demo list (never again once anyone has contacts).
      const contacts = await topUpDemoContacts(todayIn(process.env.APP_TIMEZONE || DEFAULT_TIMEZONE));
      if (contacts) console.log(`✓ Added ${contacts} demo contacts for Jordan.`);
      // The demo coach is a generic "GOE Consultant" – no real names in the demo.
      await db.update(users).set({ name: "GOE Consultant" }).where(and(eq(users.email, "coach@goe.test"), inArray(users.name, ["Sam Taylor", "Hesh"])));
      await renameDemoConsultantSteps();
      // Demo plans drift out of date as the weeks go by: re-make them around today when they have.
      const day = todayIn(process.env.APP_TIMEZONE || DEFAULT_TIMEZONE);
      if (await isDemoStale(day)) {
        await refreshDemoPlayers(day);
        console.log("✓ Refreshed the demo players' plans around today.");
      }
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
