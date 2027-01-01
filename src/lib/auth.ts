import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { players, presence, sessions, type Appearance } from "@/db/schema";
import { previewUnlocked, readSisterConfig } from "@/m020/server/config";
import { SPAWNS, TILE } from "@/game/map";
import { hashWithSecret, invitationDiagnostics, readInvitationConfig, sessionSecret, weakInvitations } from "@/lib/invitation-config";

export const COOKIE = "swy_session";
const SESSION_DAYS = 120; // the world stays open throughout 2027

export const hashSecret = (v: string) => hashWithSecret(v, sessionSecret());

export const DEFAULT_APPEARANCE: Record<"host" | "guest", Appearance> = {
  host: { skin: "#f0c39a", hair: "#3b2a2a", hairStyle: "short", outfit: "#4f7cd9" },
  guest: { skin: "#f4cfb0", hair: "#5a2e2e", hairStyle: "long", outfit: "#e0709a" },
};

let seeding: Promise<void> | null = null;
/**
 * Server-only reconciliation, once per running process (restart after env edits).
 * Existing players are identified by role; ONLY invite_hash is changed.
 * Both roles are validated first, then synchronized atomically under a DB lock.
 */
export function ensureSeeded(): Promise<void> {
  seeding ??= (async () => {
    console.info("[invitations] runtime configuration", invitationDiagnostics());
    const weak = weakInvitations();
    if (weak.length) console.warn(`[invitations] short code for: ${weak.join(", ")}. Consider 16+ random characters.`);
    const defs = readInvitationConfig();
    const result = await db.transaction(async (tx) => {
      // Serialize concurrent starts (including first-time seeding) across workers.
      await tx.execute(sql`select pg_advisory_xact_lock(735920, 1)`);
      const existing = await tx.select({
        id: players.id, role: players.role, inviteHash: players.inviteHash,
      }).from(players);
      if (existing.some((p) => p.role !== "host" && p.role !== "guest" && p.role !== "sister")) {
        throw new Error("Unexpected player role; refusing invitation synchronization");
      }
      const result: Record<"host" | "guest", "matched" | "rotated" | "created"> = {
        host: "matched",
        guest: "matched",
      };
      for (const role of ["host", "guest"] as const) {
        const d = defs[role];
        const current = existing.find((p) => p.role === role);
        if (current) {
          if (current.inviteHash !== d.hash) {
            await tx.update(players).set({ inviteHash: d.hash }).where(eq(players.id, current.id));
            result[role] = "rotated";
          }
        } else {
          const [p] = await tx.insert(players).values({
            role, name: d.name, inviteHash: d.hash, appearance: DEFAULT_APPEARANCE[role],
          }).returning({ id: players.id });
          const spawn = SPAWNS[role];
          await tx.insert(presence).values({
            playerId: p.id, x: spawn.tx * TILE, y: spawn.ty * TILE, zone: "arrival",
          });
          result[role] = "created";
        }
      }
      // M020.1: the optional third account. Additive row, and it is locked again if its code is removed.
      const sister = readSisterConfig(), third = existing.find((p) => p.role === "sister");
      if (sister && !third) {
        const [p] = await tx.insert(players).values({ role: "sister", name: sister.name, inviteHash: sister.hash, appearance: DEFAULT_APPEARANCE.guest, onboarded: true }).returning({ id: players.id });
        await tx.insert(presence).values({ playerId: p.id, x: SPAWNS.guest.tx * TILE, y: SPAWNS.guest.ty * TILE, zone: "arrival", updatedAt: new Date(0) });
      } else if (third && third.inviteHash !== (sister?.hash ?? "disabled")) {
        await tx.update(players).set({ inviteHash: sister?.hash ?? "disabled" }).where(eq(players.id, third.id));
        await tx.delete(sessions).where(eq(sessions.playerId, third.id));
      }
      return result;
    });
    console.info("[invitations] reconciliation complete", result);
  })().catch(() => {
    seeding = null;
    // Driver errors can contain query parameters. Do not log or rethrow them.
    console.error("[invitations] reconciliation failed; check configuration and database connectivity/schema");
    throw new Error("Invitation synchronization unavailable");
  });
  return seeding;
}

export async function createSession(playerId: number) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: hashSecret(token), playerId, expiresAt: expires });
  const jar = await cookies();
  // Isolated previews are shown inside a frame on another site; the real world keeps "lax".
  const framed = previewUnlocked();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: framed ? "none" : "lax",
    partitioned: framed,
    // Secure unless somebody explicitly says otherwise for a local http run.
    secure: framed ? true : process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE !== "false" : process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashSecret(token)));
  jar.delete(COOKIE);
}

export type Me = typeof players.$inferSelect;

/**
 * The couple only. Every private route asks this, so the third account is refused by default,
 * including routes written before it existed and routes restored from the sealed release.
 */
export async function getMe(): Promise<Me | null> {
  const me = await getPlayer();
  return me && (me.role === "host" || me.role === "guest") ? me : null;
}

/** Any signed-in member. Use only where the third account is deliberately allowed. */
export async function getPlayer(): Promise<Me | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ p: players })
    .from(sessions)
    .innerJoin(players, eq(players.id, sessions.playerId))
    .where(and(eq(sessions.tokenHash, hashSecret(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const found = rows[0]?.p ?? null;
  return found?.role === "sister" && !readSisterConfig() ? null : found;
}

export async function getPartner(me: Me) {
  const rows = await db.select().from(players).where(eq(players.role, me.role === "host" ? "guest" : "host")).limit(1);
  return rows[0] ?? null;
}

export const publicPlayer = (p: Me) => ({ id: p.id, role: p.role, name: p.name, appearance: p.appearance, onboarded: p.onboarded });
