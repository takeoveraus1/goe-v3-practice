import { Avatar } from "@/components/shell/app-shell";
import { cn } from "@/lib/cn";

/** A player's profile photo, or their initials when there isn't one. */
export function PlayerPhoto({ name, src, className = "size-20 text-xl", alt = "" }: { name: string; src: string | null; className?: string; alt?: string }) {
  if (!src) return <Avatar name={name} className={className} />;
  return (
    // A small JPEG from our own route, behind the player's login – nothing for next/image to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={cn("shrink-0 rounded-full bg-surface-3 object-cover", className)} />
  );
}
