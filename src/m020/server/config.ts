import { hashWithSecret, normalizeInvitation, sessionSecret } from "@/lib/invitation-config";

type Env = Readonly<Record<string, string | undefined>>;
/**
 * The third invitation is optional: without it the island stays a world for two. A wrong value only
 * switches the third account off; it can never lock the couple out.
 */
export function readSisterConfig(env: Env = process.env): { name: string; hash: string } | null {
  const code = env.INVITE_CODE_SISTER;
  if (!code) return null;
  const n = normalizeInvitation(code);
  const taken = [env.INVITE_CODE_HOST, env.INVITE_CODE_GUEST].some((c) => c && normalizeInvitation(c) === n);
  // This account belongs to somebody else in the family, so short codes are not accepted.
  if (n.length < 8 || n.length > 80 || taken) return null;
  return { name: env.PLAYER_SISTER_NAME?.trim().slice(0, 20) || "Little one", hash: hashWithSecret(code, sessionSecret(env)) };
}

/** Isolated previews only. Production always waits for the approved manual release. */
export const previewUnlocked = (env: Env = process.env) =>
  env.SWY_M020_PREVIEW === "true" && env.VERCEL_ENV !== "production" && env.CONTEXT !== "production";
