import "server-only";
import { eq } from "drizzle-orm";
import { SESSION_TYPE_META } from "@/config/schedule";
import { V3_GOAL_HORIZONS, type V3Trend } from "@/config/v3";
import { db } from "@/db";
import { v3Blocks, type SessionType } from "@/db/schema";
import { isoDateOf } from "@/lib/dates";
import { getSessionsBetween } from "@/lib/schedule/data";
import type { LocalNow } from "@/lib/schedule/time";
import { sessionStatus } from "@/lib/schedule/week";
import { getV3Plan } from "@/lib/v3/data";
import { hoursByWeek, stepProgress, summarizeRatings, summarizeTrends, type RatingSummary, type TrendSummary } from "./summary";

/**
 * Everything in one end-of-block report, gathered for one block:
 *   1. focus areas – the trend each week, the overall direction, and hours
 *   2. pathways – the 3-year aim, the road there, and goal / action-step progress
 *   3. reflections – weekly check-in journals, coach feedback and session notes
 * It works mid-block too ("so far").
 */

export interface ReportFocusArea {
  id: string;
  name: string;
  detail: string | null;
  weekly: Array<{ week: number; trend: V3Trend | null; note: string | null; hours: number }>;
  trends: TrendSummary;
  totalHours: number;
  /** Hours planned for the block (optional). */
  targetHours: number | null;
}

export interface ReportGoal {
  horizonName: string;
  title: string;
  detail: string | null;
  targetDate: string | null;
  steps: Array<{ text: string; done: boolean; doneInBlock: boolean; dueDate: string | null }>;
  progress: { done: number; total: number; fraction: number };
  doneInBlock: number;
}

/** A stage on the roadmap, in date order. */
export interface ReportStage {
  date: string;
  title: string;
  detail: string | null;
  /** The stage the most pressing goal is about. */
  pressing: boolean;
  /** The date has passed. */
  past: boolean;
}

export interface ReportCheckIn {
  week: number;
  date: string;
  notes: string | null;
  coachFeedback: string | null;
  areaNotes: Array<{ area: string; trend: V3Trend; note: string }>;
}

export interface ReportJournalEntry {
  id: string;
  date: string;
  name: string;
  type: SessionType;
  completed: boolean;
  hours: number;
  howItWent: string | null;
  feeling: number | null;
  confidence: number | null;
  notes: string | null;
}

export interface BlockReport {
  generatedOn: string;
  athlete: { id: string; name: string };
  coachName: string | null;
  aim: { team: string | null; role: string | null; year: number | null } | null;
  block: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    totalWeeks: number;
    phase: "upcoming" | "current" | "past";
    currentWeek: number | null;
  };
  focusAreas: ReportFocusArea[];
  sessions: {
    planned: number;
    done: number;
    skipped: number;
    notLogged: number;
    upcoming: number;
    totalHours: number;
    doneByType: Record<SessionType, number>;
  };
  roadmap: ReportStage[];
  goals: ReportGoal[];
  checkIns: ReportCheckIn[];
  journal: ReportJournalEntry[];
  feeling: RatingSummary;
  confidence: RatingSummary;
}

/** Whose block it is, for access checks before building the report. */
export async function blockOwner(blockId: string): Promise<string | null> {
  const block = await db.query.v3Blocks.findFirst({ columns: { athleteId: true }, where: eq(v3Blocks.id, blockId) });
  return block?.athleteId ?? null;
}

export async function getBlockReport(blockId: string, now: LocalNow, timeZone: string): Promise<BlockReport | null> {
  const athleteId = await blockOwner(blockId);
  if (!athleteId) return null;
  const plan = await getV3Plan(athleteId, now.date);
  const block = plan?.blocks.find((b) => b.id === blockId);
  if (!plan || !block) return null;

  const sessions = await getSessionsBetween(athleteId, block.startDate, block.endDate);
  const weeks = block.progress.totalWeeks;

  const focusAreas: ReportFocusArea[] = block.categories.map((c) => {
    const entries = sessions.flatMap((s) => s.hours.filter((h) => h.categoryId === c.id).map((h) => ({ date: s.date, hours: h.hours })));
    const perWeek = hoursByWeek(entries, block.startDate, weeks);
    return {
      id: c.id,
      name: c.name,
      detail: c.detail,
      weekly: c.weekly.map((w, i) => ({ week: w.week, trend: w.trend, note: w.note, hours: perWeek[i] ?? 0 })),
      trends: summarizeTrends(c.weekly.map((w) => w.trend)),
      totalHours: perWeek.reduce((n, h) => n + h, 0),
      targetHours: c.targetHours,
    };
  });

  const statuses = sessions.map((s) => sessionStatus(s, now));
  const doneByType: Record<SessionType, number> = { workout: 0, training: 0, game: 0 };
  sessions.forEach((s, i) => {
    if (statuses[i] === "logged") doneByType[s.type]++;
  });

  const inBlock = (ms: number | null) => {
    if (!ms) return false;
    const d = isoDateOf(ms, timeZone);
    return block.startDate <= d && d <= block.endDate;
  };
  const goals: ReportGoal[] = V3_GOAL_HORIZONS.flatMap((h) => {
    const goal = plan.goals[h.key];
    if (!goal) return [];
    const steps = goal.steps.map((s) => ({ text: s.text, done: Boolean(s.doneAt), doneInBlock: inBlock(s.doneAt), dueDate: s.dueDate }));
    return [
      {
        horizonName: h.name,
        title: goal.title,
        detail: goal.detail,
        targetDate: goal.targetDate,
        steps,
        progress: stepProgress(steps),
        doneInBlock: steps.filter((s) => s.doneInBlock).length,
      },
    ];
  });

  const areaName = new Map(block.categories.map((c) => [c.id, c.name]));
  const checkIns: ReportCheckIn[] = [...block.checkIns]
    .sort((a, b) => a.weekNumber - b.weekNumber)
    .map((ci) => ({
      week: ci.weekNumber,
      date: ci.date,
      notes: ci.notes,
      coachFeedback: ci.coachFeedback,
      areaNotes: ci.trends
        .filter((t): t is typeof t & { note: string } => Boolean(t.note?.trim()))
        .map((t) => ({ area: areaName.get(t.categoryId) ?? "Focus area", trend: t.trend, note: t.note })),
    }));

  const journal: ReportJournalEntry[] = sessions
    .filter((s) => s.log && (s.log.howItWent || s.log.notes || s.log.feeling || s.log.confidence || !s.log.completed))
    .map((s) => ({
      id: s.id,
      date: s.date,
      name: s.title || SESSION_TYPE_META[s.type].label,
      type: s.type,
      completed: s.log!.completed,
      hours: s.totalHours,
      howItWent: s.log!.howItWent,
      feeling: s.log!.feeling,
      confidence: s.log!.confidence,
      notes: s.log!.notes,
    }));

  const rated = (pick: (e: ReportJournalEntry) => number | null) =>
    journal.flatMap((e) => (e.completed && pick(e) ? [{ date: e.date, value: pick(e)! }] : []));

  return {
    generatedOn: now.date,
    athlete: { id: plan.athlete.id, name: plan.athlete.name },
    coachName: plan.coach?.name ?? null,
    aim: plan.profile && (plan.profile.aimTeam || plan.profile.aimRole) ? { team: plan.profile.aimTeam, role: plan.profile.aimRole, year: plan.profile.aimYear } : null,
    block: {
      id: block.id,
      name: block.name,
      startDate: block.startDate,
      endDate: block.endDate,
      totalWeeks: weeks,
      phase: block.progress.phase,
      currentWeek: block.progress.currentWeek,
    },
    focusAreas,
    sessions: {
      planned: sessions.length,
      done: statuses.filter((s) => s === "logged").length,
      skipped: statuses.filter((s) => s === "skipped").length,
      notLogged: statuses.filter((s) => s === "to_log").length,
      upcoming: statuses.filter((s) => s === "planned").length,
      totalHours: sessions.reduce((n, s) => n + s.totalHours, 0),
      doneByType,
    },
    roadmap: [...plan.milestones]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => ({ date: m.date, title: m.title, detail: m.detail, pressing: m.pressing, past: m.date < now.date })),
    goals,
    checkIns,
    journal,
    feeling: summarizeRatings(rated((e) => e.feeling)),
    confidence: summarizeRatings(rated((e) => e.confidence)),
  };
}

/** "GOE block report – Jordan Ellis – Pre-season run the team.pdf" as a safe file name. */
export function reportFileName(report: BlockReport): string {
  const clean = (s: string) => s.replace(/[^\p{L}\p{N} &'-]+/gu, " ").replace(/\s+/g, " ").trim();
  return `GOE block report - ${clean(report.athlete.name)} - ${clean(report.block.name)}.pdf`;
}
