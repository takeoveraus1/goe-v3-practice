/**
 * Consultants whose players can fill in their plan in any order – none of the
 * "Do Identity first" locks. Everyone else's plans are set up in order.
 *
 * Kept in the environment, not the code, so no one's email address is in the
 * repository: SETUP_ANY_ORDER_COACHES="coach@example.com, other@example.com"
 */
export function coachSetsUpInAnyOrder(coachEmail: string | null | undefined): boolean {
  if (!coachEmail) return false;
  const list = (process.env.SETUP_ANY_ORDER_COACHES ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(coachEmail.trim().toLowerCase());
}
