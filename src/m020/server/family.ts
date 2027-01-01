/**
 * M020.1 server authority. One source of truth: the existing `presence` table holds all three positions;
 * one additive `world_state` row holds the family invitation or embrace in progress.
 */
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { players, presence, worldState } from "@/db/schema";
import { blocked, nearestFree, roomAt } from "@/game/rooms";
import { isHere } from "@/m010/bedroom/state";
import { releasedAt, releaseRows } from "@/manual/release";
import { PARTNER_TIMEOUT_MS } from "@/lib/world";
import {
  apply, BESIDE, CHILD, FAMILY_KEY, isAdult, RANGE, readFamily, REVEAL_DELAY_MS, tend,
  type Active, type Adult, type AdultView, type Body, type Command, type Facts, type FamilyState, type FamilyView, type Member,
} from "../shared";
import { previewUnlocked, readSisterConfig } from "./config";

type Row = { key: string; value: unknown };
export type Both = { p: typeof players.$inferSelect; at: typeof presence.$inferSelect | null }[];
export const everyone = (): Promise<Both> =>
  db.select({ p: players, at: presence }).from(players).leftJoin(presence, eq(presence.playerId, players.id));

export const childReleased = (rows: readonly Row[], now: number) => {
  if (previewUnlocked()) return true;
  const at = releasedAt(rows);
  return at !== null && now >= at + REVEAL_DELAY_MS;
};
export const childReleasedNow = async () => childReleased(await releaseRows(), Date.now());

const PRIVATE_ROOMS = ["gallery", "cinema-in"];
export const privatePlace = (p: { x: number; y: number }) => PRIVATE_ROOMS.includes(roomAt(p)?.id ?? "");
const live = (at: Both[number]["at"], now: number) => !!at && now - at.updatedAt.getTime() < PARTNER_TIMEOUT_MS;
const byRole = (both: Both, role: string) => both.find((r) => r.p.role === role);

async function inBed(now: number): Promise<Record<Adult, boolean>> {
  // Loaded on demand: that module is marked server-only.
  const { peekBedroom } = await import("@/m010/bedroom/server");
  const bed = await peekBedroom();
  return { host: isHere(bed, "host", now), guest: isHere(bed, "guest", now) };
}

export function facts(both: Both, bed: Record<Adult, boolean>, now: number): Facts {
  const child = byRole(both, CHILD)?.at ?? null;
  const of = (role: Adult) => {
    const at = byRole(both, role)?.at ?? null;
    const away = !!at && (privatePlace(at) || bed[role]);
    const near = !!at && !!child && roomAt(at) === roomAt(child) && Math.hypot(at.x - child.x, at.y - child.y) <= RANGE + 8;
    return { online: live(at, now), near, away };
  };
  const host = of("host"), guest = of("guest");
  return {
    now, childOnline: live(child, now),
    online: { host: host.online, guest: guest.online },
    near: { host: host.near, guest: guest.near },
    away: { host: host.away, guest: guest.away },
  };
}

/** Serialised read-modify-write, shared by commands and expiry. */
async function change<T>(run: (state: FamilyState) => { state: FamilyState; out: T }): Promise<{ state: FamilyState; out: T }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(735920, 20)`);
    const [row] = await tx.select().from(worldState).where(eq(worldState.key, FAMILY_KEY));
    const before = readFamily(row?.value), result = run(before);
    if (result.state !== before && result.state.rev !== before.rev) {
      const set = { value: result.state, updatedAt: new Date() };
      await tx.insert(worldState).values({ key: FAMILY_KEY, ...set }).onConflictDoUpdate({ target: worldState.key, set });
    }
    return result;
  });
}

/** Read, and write only if something has expired. */
export async function currentState(rows: readonly Row[], both: Both, now: number, bed?: Record<Adult, boolean>): Promise<FamilyState> {
  const seen = readFamily(rows.find((r) => r.key === FAMILY_KEY)?.value);
  if (!seen.ask && !seen.act) return seen;
  const f = facts(both, bed ?? (await inBed(now)), now);
  if (tend(seen, f) === seen) return seen;
  return (await change((s) => ({ state: tend(s, f), out: null }))).state;
}

export async function command(cmd: Command, actor: Member, both: Both, now: number) {
  const f = facts(both, await inBed(now), now);
  const { out } = await change((s) => {
    const result = apply(s, cmd, actor, f);
    return { state: result.state, out: result };
  });
  return out;
}

const body = (at: NonNullable<Both[number]["at"]>, now: number): Body => ({
  x: at.x, y: at.y, dir: at.dir as Body["dir"], moving: at.moving, pose: at.pose === "sit" || at.pose.startsWith("comfort-") ? "sit" : "none",
  zone: at.zone, emote: at.emote, emoteAt: at.emoteAt?.getTime() ?? 0, online: live(at, now),
});

/** Where the server holds the child while she is being held. */
export function heldAt(act: Active | null, child: { x: number; y: number }, adult: { x: number; y: number }) {
  if (!act) return null;
  if (act.kind === "piggyback") return { x: adult.x, y: adult.y };
  const beside = { x: adult.x + (child.x < adult.x ? -1 : 1) * BESIDE[act.kind], y: adult.y };
  return blocked(beside) ? { x: adult.x, y: adult.y } : beside;
}

/** What one member may know about the family. Private chat, notes and places are never in here. */
export function viewFamily(viewer: Member, both: Both, state: FamilyState, released: boolean, bed: Record<Adult, boolean>, now: number): FamilyView {
  const sister = byRole(both, CHILD);
  const empty: FamilyView = { rev: state.rev, released, child: null, ask: null, act: null };
  if (!sister?.at || !released) return empty;
  const looks = Object.fromEntries((["host", "guest"] as const).map((r) => {
    const a = byRole(both, r)?.p.appearance;
    return [r, { skin: a?.skin ?? "#f0c39a", hair: a?.hair ?? "#3b2a2a", hairStyle: a?.hairStyle ?? "short", outfit: a?.outfit ?? "#4f7cd9" }];
  })) as NonNullable<FamilyView["child"]>["looks"];
  const child = { ...body(sister.at, now), name: sister.p.name, looks };
  const mine = (adult: Adult) => viewer === CHILD || viewer === adult;
  const ask = state.ask && mine(state.ask.adult) ? state.ask : null;
  if (viewer !== CHILD) {
    // Where the child is only matters to an adult while she is really here.
    return { ...empty, child, ask, act: state.act };
  }
  const adults: AdultView[] = both.filter((r) => isAdult(r.p.role)).map((r) => {
    const role = r.p.role as Adult;
    const hidden: Body = { x: 0, y: 0, dir: "down", moving: false, pose: "none", zone: "wild", emote: null, emoteAt: 0, online: false };
    const seen = r.at && !privatePlace(r.at) && !bed[role] ? body(r.at, now) : hidden;
    return { ...seen, role, name: r.p.name, appearance: r.p.appearance as AdultView["appearance"] };
  });
  return { ...empty, child, ask, act: state.act, adults };
}

/** Added to the couple's existing sync reply; uses the rows that request has already read. */
/**
 * Back after a real absence (not a brief blink): she was following somebody meanwhile, so she returns
 * beside an adult she may see, never to the stale spot her device remembers.
 */
export function rejoinSpot(at: Both[number]["at"], both: Both, bed: Record<Adult, boolean>, now: number) {
  if (at && now - at.updatedAt.getTime() <= REJOIN_MS) return null;
  const adult = both.find((r) => isAdult(r.p.role) && live(r.at, now) && !privatePlace(r.at!) && !bed[r.p.role as Adult])?.at;
  if (!adult) return null;
  const beside = nearestFree({ x: adult.x + 14, y: adult.y });
  return roomAt(beside)?.id === roomAt(adult)?.id ? beside : nearestFree(adult);
}
export const REJOIN_MS = 30_000;

export async function familySync(rows: readonly Row[], both: Both, viewer: string) {
  if (!readSisterConfig() || !isAdult(viewer) || !byRole(both, CHILD)) return {};
  const now = Date.now(), released = childReleased(rows, now);
  const state = released ? await currentState(rows, both, now) : readFamily(null);
  return { family: viewFamily(viewer, both, state, released, { host: false, guest: false }, now) };
}
export { inBed };
