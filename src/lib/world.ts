export const DIRS = ["up", "down", "left", "right"] as const;
export const COUPLE_KINDS = ["hug", "hands", "dance", "flower"] as const;
/** link-a leads and link-b follows while walking hand in hand; the other -a/-b poses are short animations. */
export const POSES = [
  "none", "sit", "work", "hug-a", "hug-b", "hands-a", "hands-b", "dance-a", "dance-b", "flower-a", "flower-b", "link-a", "link-b",
] as const;
export const EMOTES = ["wave", "heart", "laugh", "flower", "sparkle", "sleepy", "popcorn"] as const;
export const ZONE_IDS = [
  "arrival", "plaza", "cafe", "cinema", "garden", "home", "hill", "pier", "gallery", "cafe-in", "home-in", "cinema-in", "vista", "wild",
] as const;
export const PARTNER_TIMEOUT_MS = 8000;
export const INTERACT_RANGE = 56; // native pixels
export const INTERACT_TTL_MS = 30_000;
