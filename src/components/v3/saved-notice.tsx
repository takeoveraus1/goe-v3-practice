import { CircleCheck } from "lucide-react";

const MESSAGES: Record<string, string> = {
  profile: "Identity & Archetype saved.",
  block: "Training block saved.",
  "block-deleted": "Training block deleted.",
  goals: "Action Steps saved.",
  roadmap: "Player Roadmap saved.",
  added: "Session added to the week.",
  repeated: "Session added – and repeated for the coming weeks.",
  updated: "Session updated.",
  deleted: "Session deleted.",
  copied: "Last week's sessions are in. Change anything that's different this week.",
  logged: "Logged – nice work. It all goes into your end-of-block report.",
  skipped: "Marked as didn't happen.",
  coach: "You're now linked with your coach. They can see your plan and leave feedback on your check-ins.",
  details: "Details saved.",
  "file-uploaded": "Uploaded – here's what's in it.",
  "file-ready": "Uploaded. Now check where each column goes, then add the contacts.",
  "file-uploaded-only": "Uploaded – here's what's in it.",
  "contact-added": "Contact added.",
  "contact-saved": "Contact saved.",
  "contact-deleted": "Contact deleted.",
  "contacts-removed": "Done – the contacts from this file are out of the list. The file itself is still here.",
  "player-added": "Player added. You fill in everything for them – start with Identity & Archetype and a training block.",
};

/** Confirmation after a save that redirected back to the page. */
export function SavedNotice({ saved }: { saved: string | string[] | undefined }) {
  const key = typeof saved === "string" ? saved : undefined;
  if (!key) return null;
  const message = MESSAGES[key] ?? (/^\d+$/.test(key) ? `Week ${key} check-in saved.` : null);
  if (!message) return null;
  return (
    <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-good-soft px-4 py-2.5 text-sm text-good">
      <CircleCheck className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
