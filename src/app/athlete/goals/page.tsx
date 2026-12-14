import { redirect } from "next/navigation";
import { requireAthlete } from "@/lib/auth/dal";

/** For now the consultant sets the goals and action steps; players see them, and tick steps off, on their Pathways page. */
export default async function Page() {
  await requireAthlete();
  redirect("/athlete/pathways");
}
