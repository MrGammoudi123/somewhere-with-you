import { KINDS, SOLOS } from "@/game/choreography";

export const DIRS = ["up", "down", "left", "right"] as const;
/**
 * link-a leads and link-b follows while walking hand in hand. In the other pairs, -a asked and -b said yes;
 * the server only accepts them while that reaction is really running.
 */
export const POSES = ["none", "sit", "work", "link-a", "link-b", ...KINDS.flatMap((k) => [`${k}-a`, `${k}-b`] as const)] as const;
export const EMOTES = [...SOLOS, "popcorn"] as const;
export const ZONE_IDS = [
  "arrival", "plaza", "cafe", "cinema", "garden", "home", "hill", "pier", "gallery", "cafe-in", "home-in", "cinema-in", "vista", "wild",
] as const;
export const PARTNER_TIMEOUT_MS = 8000;
export const INTERACT_RANGE = 56; // native pixels
export const INTERACT_TTL_MS = 30_000;
