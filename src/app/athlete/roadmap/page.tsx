import { redirect } from "next/navigation";
import { requireAthlete } from "@/lib/auth/dal";

/** For now the consultant fills in Pathways; players see it on their Pathways page. */
export default async function Page() {
  await requireAthlete();
  redirect("/athlete/pathways");
}
