/**
 * Profile photos: one small square JPEG per player. The browser crops and
 * shrinks the picture before it's sent, so what arrives is small; the server
 * still checks it's really a JPEG and not too big.
 */

/** Width and height of the stored photo, in pixels. */
export const PHOTO_SIZE = 512;
/** Anything bigger than this wasn't made by our upload. */
export const PHOTO_MAX_BYTES = 600_000;
export const PHOTO_TYPE = "image/jpeg";

/** True for a JPEG file (it starts FF D8 FF). */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Where a player's photo is served. The version changes with each new photo, so browsers can keep it. */
export function photoUrl(athleteId: string, version: number): string {
  return `/api/photos/${encodeURIComponent(athleteId)}?v=${version}`;
}
