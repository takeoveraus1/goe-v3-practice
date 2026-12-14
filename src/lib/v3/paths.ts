import type { Role } from "@/db/schema";

/**
 * A page of an athlete's plan, as seen by whoever is editing it: the dashboard
 * by default, or one of its pages ("/development", "/pathways").
 */
export function v3PlanPath(viewer: { role: Role }, athleteId: string, page = ""): string {
  return `${viewer.role === "coach" ? `/coach/athletes/${athleteId}` : "/athlete"}${page}`;
}
