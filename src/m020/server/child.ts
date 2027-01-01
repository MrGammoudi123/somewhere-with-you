/** The third player's heartbeat: publish her position, receive the shared island without its private parts. */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { presence, worldState } from "@/db/schema";
import { MAP_H, MAP_W, TILE, zoneAt } from "@/game/map";
import { blocked, isSeat, nearestFree, roomAt } from "@/game/rooms";
import { emptyWorld, readWorld, viewFor } from "@/lib/activities";
import { revision, syncRows } from "@/lib/activities-server";
import type { Me } from "@/lib/auth";
import { midnightState } from "@/lib/midnight-server";
import { DIRS, HEARTBEAT_MS, ZONE_IDS } from "@/lib/world";
import { CHILD_EMOTES, CHILD_TAB_KEY, FAMILY_KEY, isAdult } from "../shared";
import { childReleased, currentState, everyone, heldAt, inBed, privatePlace, rejoinSpot, viewFamily } from "./family";

const num = (v: unknown, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(0, v)) : 0);

export async function childSync(req: Request, me: Me, b: Record<string, unknown>, released: boolean, t1: number) {
  const now = new Date(), ms = now.getTime();
  const tab = typeof b.tab === "string" && /^[\w-]{8,40}$/.test(b.tab) ? b.tab : null;
  if (tab) {
    const [row] = await db.select().from(worldState).where(eq(worldState.key, CHILD_TAB_KEY));
    const owner = (row?.value as { tab?: string } | undefined)?.tab;
    if (owner && owner !== tab && !b.claim) return { superseded: true };
    if (owner !== tab) {
      const set = { value: { tab }, updatedAt: now };
      await db.insert(worldState).values({ key: CHILD_TAB_KEY, ...set }).onConflictDoUpdate({ target: worldState.key, set });
    }
  }
  const [rows, both, bed, familyRow] = await Promise.all([
    syncRows(), everyone(), inBed(ms), db.select().from(worldState).where(eq(worldState.key, FAMILY_KEY)),
  ]);
  const mine = both.find((r) => r.p.id === me.id)!;
  let correction: { x: number; y: number; dir: string } | null = null;

  // Before the reveal nothing is published at all: nobody may stumble over her.
  if (released && typeof b.x === "number" && typeof b.y === "number") {
    const requested = { x: num(b.x, Number.MAX_SAFE_INTEGER), y: num(b.y, Number.MAX_SAFE_INTEGER) };
    let pos = roomAt(requested) ? requested : { x: num(requested.x, MAP_W * TILE), y: num(requested.y, MAP_H * TILE) };
    const dir = DIRS.includes(b.dir as never) ? (b.dir as string) : "down";
    const safeSpot = () => (mine.at && !privatePlace(mine.at) ? { x: mine.at.x, y: mine.at.y } : { x: 29.5 * TILE, y: 33 * TILE });
    const rejoin = rejoinSpot(mine.at, both, bed, ms);
    if (rejoin) { pos = rejoin; correction = { ...rejoin, dir: "down" }; }
    else if (privatePlace(pos)) { pos = safeSpot(); correction = { ...pos, dir: "down" }; }
    else if (!isSeat(pos) && blocked(pos)) { pos = nearestFree(pos); correction = { ...pos, dir }; }

    // A presence row that is about to come back online counts as online for expiry.
    mine.at = { ...(mine.at ?? { playerId: me.id, emote: null, emoteAt: null, dir, moving: false, pose: "none", zone: "arrival" }), ...pos, updatedAt: now };
    const state = await currentState(familyRow, both, ms, bed);
    const holder = state.act && both.find((r) => r.p.role === state.act!.adult)?.at;
    const held = holder ? heldAt(state.act, pos, holder) : null;
    if (held) { pos = held; correction = null; }
    const zone = roomAt(pos)?.id ?? zoneAt(Math.floor(pos.x / TILE), Math.floor(pos.y / TILE))?.id ?? (ZONE_IDS.includes(b.zone as never) ? (b.zone as string) : "wild");
    const set = {
      x: pos.x, y: pos.y, dir, moving: !correction && !!b.moving, pose: b.pose === "sit" && !held ? "sit" : "none", zone, updatedAt: now,
      ...(CHILD_EMOTES.includes(b.emote as never) ? { emote: b.emote as string, emoteAt: now } : {}),
    };
    const old = mine.at;
    const [stored] = await db.select().from(presence).where(eq(presence.playerId, me.id));
    const changed = !stored || "emote" in set || stored.x !== set.x || stored.y !== set.y || stored.dir !== set.dir || stored.moving !== set.moving
      || stored.pose !== set.pose || ms - stored.updatedAt.getTime() >= HEARTBEAT_MS;
    if (changed) await db.insert(presence).values({ playerId: me.id, ...set }).onConflictDoUpdate({ target: presence.playerId, set });
    mine.at = { ...old, ...set, emote: set.emote ?? old.emote, emoteAt: set.emoteAt ?? old.emoteAt };
  }

  // The island looks the same for her; the couple's question cards and answers are not part of it.
  const world = readWorld(rows), shared = emptyWorld();
  Object.assign(shared, { garden: world.garden, home: world.home, flowers: world.flowers, together: world.together });
  Object.assign(shared.cafe, { recipe: world.cafe.recipe, step: world.cafe.step, served: world.cafe.served });
  const state = await currentState(familyRow, both, ms, bed);
  return {
    t: ms, t1, t2: Date.now(), correction, partner: null, messages: [],
    midnight: midnightState(req, rows), rev: revision(rows),
    ...(b.rev === revision(rows) ? {} : { world: viewFor(shared, "guest") }),
    family: viewFamily("sister", both, state, childReleased(rows, ms), bed, ms),
    others: both.filter((r) => isAdult(r.p.role)).length,
  };
}
