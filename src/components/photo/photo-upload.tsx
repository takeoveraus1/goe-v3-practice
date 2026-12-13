"use client";

import { Camera, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { removePlayerPhoto, savePlayerPhoto } from "@/app/actions/photos";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import type { FormState } from "@/lib/form-state";
import { PHOTO_SIZE, PHOTO_TYPE } from "@/lib/photos";
import { PlayerPhoto } from "./player-photo";

/** Crops the middle square out of a picture and shrinks it, so only a small JPEG is sent. */
async function squareJpeg(file: File, size: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(size, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.fillStyle = "#ffffff"; // see-through PNGs get a white background
  ctx.fillRect(0, 0, out, out);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No JPEG"))), PHOTO_TYPE, 0.85));
}

/**
 * Add, change or remove a profile photo. Optional. For a consultant changing a
 * player they manage, `athleteId` says which player.
 */
export function PhotoUpload({ name, src, athleteId, forConsultant = false }: { name: string; src: string | null; athleteId?: string; forConsultant?: boolean }) {
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();

  function send(action: typeof savePlayerPhoto, photo?: Blob) {
    const formData = new FormData();
    if (athleteId) formData.set("athleteId", athleteId);
    if (photo) formData.set("photo", new File([photo], "photo.jpg", { type: PHOTO_TYPE }));
    startTransition(async () => setState(await action({}, formData)));
  }

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ error: "Choose a picture – a JPEG or PNG." });
    try {
      send(savePlayerPhoto, await squareJpeg(file, PHOTO_SIZE));
    } catch {
      setState({ error: "That photo couldn't be read. Try a JPEG or PNG." });
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <PlayerPhoto name={name} src={src} className="size-24 text-2xl" alt={src ? `Profile photo of ${name}` : ""} />
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap gap-2">
          <label className={buttonClasses("secondary", "sm", pending ? "pointer-events-none opacity-60" : "cursor-pointer")}>
            <Camera className="size-4" aria-hidden />
            {pending ? "Saving…" : src ? "Change photo" : "Add a photo"}
            <input type="file" accept="image/*" className="sr-only" onChange={onPick} disabled={pending} />
          </label>
          {src ? (
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => send(removePlayerPhoto)}>
              <Trash2 className="size-4" aria-hidden />
              Remove photo
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-ink-3">Optional. A clear head-and-shoulders shot works best{forConsultant ? "" : " – your consultant will see it"}.</p>
        <FormMessage state={state} />
      </div>
    </div>
  );
}
