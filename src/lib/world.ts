export const DIRS = ["up", "down", "left", "right"] as const;
export const POSES = ["none", "sit", "hug-a", "hug-b", "hands-a", "hands-b"] as const;
export const EMOTES = ["wave", "heart", "laugh", "flower", "sparkle", "sleepy"] as const;
export const ZONE_IDS = ["arrival", "plaza", "cafe", "cinema", "garden", "home", "hill", "gallery", "wild"] as const;
export const PARTNER_TIMEOUT_MS = 8000;
export const INTERACT_RANGE = 56; // native pixels
export const INTERACT_TTL_MS = 30_000;
