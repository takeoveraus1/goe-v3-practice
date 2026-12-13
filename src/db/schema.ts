import { relations, sql } from "drizzle-orm";
import { blob, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { CONTACT_FILE_KINDS, type FilePreview } from "../config/files";
import { HANDS } from "../config/player-details";
import { TIERS } from "../config/tiers";

/**
 * GOE Platform – Version 3 Practice. Accounts (athletes and coaches, linked by a
 * coach's invite code) and each athlete's plan.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

/** Epoch milliseconds. */
const createdAt = () =>
  integer("created_at", { mode: "number" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

export type Role = "athlete" | "coach";

export const users = sqliteTable(
  "users",
  {
    id: id(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["athlete", "coach"] }).notNull(),
    /** Coaches share this code so athletes can join their roster. */
    inviteCode: text("invite_code"),
    /** IANA time zone reported by the person's browser, e.g. Australia/Sydney. Reminders use it. */
    timeZone: text("time_zone"),
    /** Mobile number in international format (+61412345678). Required for players: reminders are texted to it. */
    phone: text("phone"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email), uniqueIndex("users_invite_code_idx").on(t.inviteCode)],
);

/** Which coach an athlete belongs to (set with the coach's invite code). */
export const athleteProfiles = sqliteTable(
  "athlete_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    coachId: text("coach_id").references(() => users.id, { onDelete: "set null" }),
    /** Subscription tier – decides which features the player can open. See src/config/tiers.ts. */
    tier: text("tier", { enum: TIERS }).notNull().default("free"),
    /**
     * A player the consultant added and looks after themselves: no email, no login,
     * no reminders. The consultant fills everything in, weekly check-ins included.
     */
    managed: integer("managed", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("athlete_profiles_coach_idx").on(t.coachId)],
);

// ─────────────────────────────────────────────────────────────────────────────
// The plan: archetype & context, training blocks, categories, weekly check-ins,
// goals with action steps, and road map milestones. See src/config/v3.ts.
// ─────────────────────────────────────────────────────────────────────────────

/** Archetype labels (no weights) and the athlete's current context. One row per athlete. */
export const v3Profiles = sqliteTable("v3_profiles", {
  athleteId: text("athlete_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  primaryArchetype: text("primary_archetype"),
  secondaryArchetype: text("secondary_archetype"),
  /** Context keys from V3_CONTEXTS – off-season, lead-up to trials, coming back from injury… */
  contexts: text("contexts", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  contextNote: text("context_note"),
  /** Player Roadmap: where the athlete is aiming to be in ~3 years – which team, and what role in it. */
  aimTeam: text("aim_team"),
  aimRole: text("aim_role"),
  /** The year they're aiming for (about three years out). */
  aimYear: integer("aim_year"),
  updatedAt: integer("updated_at", { mode: "number" }),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
});

export interface V3ReviewPoint {
  /** YYYY-MM-DD, within the block. */
  date: string;
  label: string;
}

/** A training block: when it starts, when it finishes, and when it gets reviewed. */
export const v3Blocks = sqliteTable(
  "v3_blocks",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** YYYY-MM-DD */
    startDate: text("start_date").notNull(),
    /** YYYY-MM-DD – the last day of the block. */
    endDate: text("end_date").notNull(),
    reviewPoints: text("review_points", { mode: "json" }).$type<V3ReviewPoint[]>().notNull().default(sql`'[]'`),
    notes: text("notes"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "number" }),
  },
  (t) => [index("v3_blocks_athlete_idx").on(t.athleteId, t.startDate)],
);

/** Up to four open-ended categories per block – whatever the athlete wants to work on. */
export const v3Categories = sqliteTable(
  "v3_categories",
  {
    id: id(),
    blockId: text("block_id")
      .notNull()
      .references(() => v3Blocks.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    /** What it looks like when it's going well / cues. */
    detail: text("detail"),
    /** Hours to put into this focus area over the block (optional), e.g. 3. */
    targetHours: real("target_hours"),
  },
  (t) => [index("v3_categories_block_idx").on(t.blockId, t.position)],
);

/** One weekly check-in per block week. */
export const v3CheckIns = sqliteTable(
  "v3_check_ins",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockId: text("block_id")
      .notNull()
      .references(() => v3Blocks.id, { onDelete: "cascade" }),
    weekNumber: integer("week_number").notNull(),
    /** YYYY-MM-DD the check-in was submitted. */
    date: text("date").notNull(),
    notes: text("notes"),
    coachFeedback: text("coach_feedback"),
    coachFeedbackAt: integer("coach_feedback_at", { mode: "number" }),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "number" }),
  },
  (t) => [
    index("v3_check_ins_athlete_idx").on(t.athleteId, t.date),
    uniqueIndex("v3_check_ins_block_week_idx").on(t.blockId, t.weekNumber),
  ],
);

/** Trending up / staying the same / trending down, for one category in one check-in. */
export const v3CheckInTrends = sqliteTable(
  "v3_check_in_trends",
  {
    checkInId: text("check_in_id")
      .notNull()
      .references(() => v3CheckIns.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => v3Categories.id, { onDelete: "cascade" }),
    trend: text("trend", { enum: ["up", "same", "down"] }).notNull(),
    note: text("note"),
  },
  (t) => [primaryKey({ columns: [t.checkInId, t.categoryId] })],
);

/** At most two goals per athlete: the most pressing one and the longer-term one. */
export const v3Goals = sqliteTable(
  "v3_goals",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    horizon: text("horizon", { enum: ["pressing", "long_term"] }).notNull(),
    title: text("title").notNull(),
    /** Why it matters / what achieving it looks like. */
    detail: text("detail"),
    /** YYYY-MM-DD, optional. */
    targetDate: text("target_date"),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "number" }),
  },
  (t) => [uniqueIndex("v3_goals_athlete_horizon_idx").on(t.athleteId, t.horizon)],
);

/** Step-by-step action steps towards a goal, in order. */
export const v3GoalSteps = sqliteTable(
  "v3_goal_steps",
  {
    id: id(),
    goalId: text("goal_id")
      .notNull()
      .references(() => v3Goals.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    /** YYYY-MM-DD the step is due (optional). */
    dueDate: text("due_date"),
    /** Epoch ms when ticked off; null while still to do. */
    doneAt: integer("done_at", { mode: "number" }),
  },
  (t) => [index("v3_goal_steps_goal_idx").on(t.goalId, t.position)],
);

/** The roadmap: the stages over the next 6–12 months, in date order (trials, tournaments, teams to try out for…). */
export const v3Milestones = sqliteTable(
  "v3_milestones",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD */
    date: text("date").notNull(),
    title: text("title").notNull(),
    detail: text("detail"),
    /** The stage the most pressing goal is about – highlighted on the roadmap, with the action steps under it. */
    pressing: integer("pressing", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("v3_milestones_athlete_idx").on(t.athleteId, t.date)],
);

// ─────────────────────────────────────────────────────────────────────────────
// Weekly schedule, session logging and post-session reminders.
// ─────────────────────────────────────────────────────────────────────────────

export const SESSION_TYPES = ["workout", "training", "game"] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

/** A planned workout, training session or game on the player's week. */
export const v3Sessions = sqliteTable(
  "v3_sessions",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** The training block the date falls in, when there is one. */
    blockId: text("block_id").references(() => v3Blocks.id, { onDelete: "set null" }),
    /** Sessions added together with "repeat weekly" share a series id. */
    seriesId: text("series_id"),
    /** YYYY-MM-DD, in the player's own calendar. */
    date: text("date").notNull(),
    /** HH:MM, local time. */
    startTime: text("start_time").notNull(),
    /** HH:MM, local time. The reminder goes out once this has passed. */
    endTime: text("end_time").notNull(),
    type: text("type", { enum: SESSION_TYPES }).notNull(),
    /** Optional name, e.g. "Workout A". */
    title: text("title"),
    /** Focus areas (v3_categories ids) planned for this session. */
    plannedCategoryIds: text("planned_category_ids", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "number" }),
  },
  (t) => [index("v3_sessions_athlete_date_idx").on(t.athleteId, t.date), index("v3_sessions_series_idx").on(t.seriesId)],
);

/** What the player logged after a session. One per session. */
export const v3SessionLogs = sqliteTable("v3_session_logs", {
  sessionId: text("session_id")
    .primaryKey()
    .references(() => v3Sessions.id, { onDelete: "cascade" }),
  /** Did the session happen? */
  completed: integer("completed", { mode: "boolean" }).notNull(),
  howItWent: text("how_it_went"),
  /** 1 (rough) – 5 (great). */
  feeling: integer("feeling"),
  /** 1 (low) – 5 (high). */
  confidence: integer("confidence"),
  /** "Anything else" – free text, the more detail the better. */
  notes: text("notes"),
  loggedAt: integer("logged_at", { mode: "number" }).notNull(),
  updatedAt: integer("updated_at", { mode: "number" }),
});

/** Hours spent on one focus area in one session. Totals per week and block are added up from these. */
export const v3SessionHours = sqliteTable(
  "v3_session_hours",
  {
    sessionId: text("session_id")
      .notNull()
      .references(() => v3Sessions.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => v3Categories.id, { onDelete: "cascade" }),
    hours: real("hours").notNull(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.categoryId] })],
);

export const NOTIFICATION_CHANNELS = ["email", "sms"] as const;
export type NotificationChannelName = (typeof NOTIFICATION_CHANNELS)[number];

/**
 * Outbox: every reminder is written here first, then a channel sends it.
 * The dedupe key makes sure nobody is reminded twice about the same thing.
 */
export const v3Notifications = sqliteTable(
  "v3_notifications",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["session_reminder", "daily_digest"] }).notNull(),
    channel: text("channel", { enum: NOTIFICATION_CHANNELS }).notNull(),
    /** e.g. "session:<id>" or "digest:<athlete>:<date>", with ":sms" on the end for texts. */
    dedupeKey: text("dedupe_key").notNull(),
    /** Sessions this reminder is about. */
    sessionIds: text("session_ids", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    subject: text("subject").notNull(),
    bodyText: text("body_text").notNull(),
    linkUrl: text("link_url"),
    status: text("status", { enum: ["pending", "sent", "failed", "skipped"] }).notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    /** Why it failed or was skipped (e.g. email not configured yet). */
    lastError: text("last_error"),
    createdAt: createdAt(),
    sentAt: integer("sent_at", { mode: "number" }),
  },
  (t) => [uniqueIndex("v3_notifications_dedupe_idx").on(t.dedupeKey), index("v3_notifications_status_idx").on(t.status)],
);

// ── About the player ────────────────────────────────────────────────────────

/**
 * Basic details a player adds after signing up (all optional): date of birth,
 * where they're based, school and team, socials and highlights, and a parent or
 * guardian to contact for players under 18.
 */
export const playerDetails = sqliteTable("player_details", {
  athleteId: text("athlete_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** YYYY-MM-DD */
  dateOfBirth: text("date_of_birth"),
  /** e.g. "Parramatta, NSW" */
  basedIn: text("based_in"),
  heightCm: integer("height_cm"),
  /** Optional. */
  weightKg: integer("weight_kg"),
  hand: text("hand", { enum: HANDS }),
  /** Keys from PLAYER_POSITIONS. */
  positions: text("positions", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  school: text("school"),
  /** The year they finish school ("class of"). */
  schoolFinishYear: integer("school_finish_year"),
  team: text("team"),
  /** Handles without the @. */
  instagram: text("instagram"),
  xHandle: text("x_handle"),
  highlightsUrl: text("highlights_url"),
  guardianName: text("guardian_name"),
  /** E.164, like users.phone. */
  guardianPhone: text("guardian_phone"),
  guardianEmail: text("guardian_email"),
  updatedAt: integer("updated_at", { mode: "number" }),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
});

/**
 * A player's profile photo (optional): one small JPEG, resized in the browser
 * before upload and kept in the database itself, so no separate file storage
 * service is needed.
 */
export const playerPhotos = sqliteTable("player_photos", {
  athleteId: text("athlete_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  updatedAt: integer("updated_at", { mode: "number" }).notNull(),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
});

/**
 * Files a player keeps on the platform – for now, their contact list of coaches,
 * scouts and recruiters. Small files (up to 4 MB) kept in the database itself, so
 * no separate file storage service is needed.
 */
export const playerFiles = sqliteTable(
  "player_files",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: CONTACT_FILE_KINDS }).notNull().default("contacts"),
    /** The file's name as uploaded (cleaned up). */
    name: text("name").notNull(),
    /** Decided from the file's extension, never taken from the browser. */
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    data: blob("data", { mode: "buffer" }).notNull(),
    /** What's shown on screen (a table, a document's text…), worked out on upload. Null for older uploads until first viewed. */
    preview: text("preview", { mode: "json" }).$type<FilePreview>(),
    uploadedBy: text("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("player_files_athlete_idx").on(t.athleteId, t.kind)],
);

/**
 * A player's contacts list – one row per coach, scout, recruiter or trainer.
 * Filled in by hand, or from a spreadsheet they upload, then edited and added to
 * on the platform. The columns match our contacts template.
 */
export const playerContacts = sqliteTable(
  "player_contacts",
  {
    id: id(),
    athleteId: text("athlete_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** e.g. "Head coach", "Scout". */
    role: text("role"),
    /** Team, school or program. */
    organization: text("organization"),
    /** e.g. "NCAA D1", "U18 state league". */
    level: text("level"),
    email: text("email"),
    /** As typed – numbers from other countries are kept as they are. */
    phone: text("phone"),
    /** Instagram or X handle, or a link. */
    social: text("social"),
    /** How the player knows them. */
    howMet: text("how_met"),
    /** YYYY-MM-DD */
    lastContact: text("last_contact"),
    nextStep: text("next_step"),
    notes: text("notes"),
    /** The uploaded file this contact came from, if any. */
    sourceFileId: text("source_file_id").references(() => playerFiles.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "number" }),
    updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [index("player_contacts_athlete_idx").on(t.athleteId), index("player_contacts_file_idx").on(t.sourceFileId)],
);

export const usersRelations = relations(users, ({ one }) => ({
  athleteProfile: one(athleteProfiles, { fields: [users.id], references: [athleteProfiles.userId] }),
}));

export const athleteProfilesRelations = relations(athleteProfiles, ({ one }) => ({
  user: one(users, { fields: [athleteProfiles.userId], references: [users.id] }),
}));

export const v3BlocksRelations = relations(v3Blocks, ({ many }) => ({
  categories: many(v3Categories),
  checkIns: many(v3CheckIns),
}));

export const v3CategoriesRelations = relations(v3Categories, ({ one }) => ({
  block: one(v3Blocks, { fields: [v3Categories.blockId], references: [v3Blocks.id] }),
}));

export const v3CheckInsRelations = relations(v3CheckIns, ({ one, many }) => ({
  block: one(v3Blocks, { fields: [v3CheckIns.blockId], references: [v3Blocks.id] }),
  trends: many(v3CheckInTrends),
}));

export const v3CheckInTrendsRelations = relations(v3CheckInTrends, ({ one }) => ({
  checkIn: one(v3CheckIns, { fields: [v3CheckInTrends.checkInId], references: [v3CheckIns.id] }),
}));

export const v3GoalsRelations = relations(v3Goals, ({ many }) => ({
  steps: many(v3GoalSteps),
}));

export const v3GoalStepsRelations = relations(v3GoalSteps, ({ one }) => ({
  goal: one(v3Goals, { fields: [v3GoalSteps.goalId], references: [v3Goals.id] }),
}));

export const v3SessionsRelations = relations(v3Sessions, ({ one, many }) => ({
  log: one(v3SessionLogs, { fields: [v3Sessions.id], references: [v3SessionLogs.sessionId] }),
  hours: many(v3SessionHours),
}));

export const v3SessionLogsRelations = relations(v3SessionLogs, ({ one }) => ({
  session: one(v3Sessions, { fields: [v3SessionLogs.sessionId], references: [v3Sessions.id] }),
}));

export const v3SessionHoursRelations = relations(v3SessionHours, ({ one }) => ({
  session: one(v3Sessions, { fields: [v3SessionHours.sessionId], references: [v3Sessions.id] }),
}));

export type User = typeof users.$inferSelect;
export type AthleteProfile = typeof athleteProfiles.$inferSelect;
export type V3Profile = typeof v3Profiles.$inferSelect;
export type V3Block = typeof v3Blocks.$inferSelect;
export type V3Category = typeof v3Categories.$inferSelect;
export type V3CheckIn = typeof v3CheckIns.$inferSelect;
export type V3CheckInTrend = typeof v3CheckInTrends.$inferSelect;
export type V3Goal = typeof v3Goals.$inferSelect;
export type V3GoalStep = typeof v3GoalSteps.$inferSelect;
export type V3Milestone = typeof v3Milestones.$inferSelect;
export type V3Session = typeof v3Sessions.$inferSelect;
export type V3SessionLog = typeof v3SessionLogs.$inferSelect;
export type V3SessionHours = typeof v3SessionHours.$inferSelect;
export type V3Notification = typeof v3Notifications.$inferSelect;
export type PlayerDetails = typeof playerDetails.$inferSelect;
export type PlayerFile = typeof playerFiles.$inferSelect;
export type PlayerContact = typeof playerContacts.$inferSelect;
