import { and, desc, eq, gt, gte, or } from "drizzle-orm";
import { db } from "@/db";
import { interactions, messages, players, presence } from "@/db/schema";
import { GALLERY_DOOR, galleryCollides, gallerySpawn, inGallery } from "@/game/gallery";
import { MAP_H, MAP_W, TILE, zoneAt } from "@/game/map";
import { blocked, isSeat, nearestFree, roomAt } from "@/game/rooms";
import { T } from "@/i18n/tn";
import { readWorld, viewFor, type Role } from "@/lib/activities";
import { countSharedMinute, revision, syncRows } from "@/lib/activities-server";
import { getMe } from "@/lib/auth";
import { CINEMA_KEY, readCinema, viewCinema } from "@/lib/cinema";
import { tendCinema } from "@/lib/cinema-server";
import { galleryUnlocked, midnightState } from "@/lib/midnight-server";
import { DIRS, EMOTES, PARTNER_TIMEOUT_MS, POSES, ZONE_IDS } from "@/lib/world";

export const dynamic = "force-dynamic";

type Body = {
  x?: number;
  y?: number;
  dir?: string;
  moving?: boolean;
  pose?: string;
  zone?: string;
  emote?: string | null;
  sinceMsg?: number;
  rev?: number;
  /** Cinema revision and row identity the client already has. */
  crev?: number;
  cid?: string;
};

const num = (v: unknown, lo: number, hi: number, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
const zoneOf = (p: { x: number; y: number }) => roomAt(p)?.id ?? zoneAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE))?.id ?? "wild";

/**
 * One round-trip per tick: publish my state, receive my partner's state, new chat messages,
 * couple-interaction updates, the shared activities (only when they changed), the cinema
 * screen (only when it changed) and the midnight clock. Everything else that used to poll
 * now rides on this request.
 */
export async function POST(req: Request) {
  const t1 = Date.now(); // with t2, lets the client estimate the server clock
  const me = await getMe();
  if (!me) return Response.json({ error: T.err.unauthorized }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const now = new Date();
  const pose = POSES.includes(b.pose as never) ? (b.pose as string) : "none";

  // --- position: rooms are disjoint regions, the library is gated by the server clock
  const requested = { x: num(b.x, 0, Number.MAX_SAFE_INTEGER, 0), y: num(b.y, 0, Number.MAX_SAFE_INTEGER, 0) };
  const galleryRequested = inGallery(requested) || b.zone === "gallery";
  const room = roomAt(requested);
  let correction: { x: number; y: number; dir: string } | null = null;
  if (galleryRequested) {
    const open = galleryUnlocked(req);
    const safe = open && inGallery(requested) && (!galleryCollides(requested) || isSeat(requested));
    if (!safe) correction = open ? gallerySpawn(me.role as Role) : { ...GALLERY_DOOR, dir: "down" };
  }
  let pos = correction ?? (room ? requested : { x: num(requested.x, 0, MAP_W * TILE, 0), y: num(requested.y, 0, MAP_H * TILE, 0) });
  // Nobody stands inside a wall: seats and couple animations are the only allowed overlaps.
  if (!correction && !pose.includes("-") && !isSeat(pos) && blocked(pos)) {
    const free = nearestFree(pos);
    correction = { ...free, dir: DIRS.includes(b.dir as never) ? (b.dir as string) : "down" };
    pos = free;
  }
  const place = { x: pos.x, y: pos.y };
  const claimed = ZONE_IDS.includes(b.zone as never) ? (b.zone as string) : "wild";
  const set = {
    ...place,
    dir: correction?.dir ?? (DIRS.includes(b.dir as never) ? (b.dir as string) : "down"),
    moving: !correction && !!b.moving,
    pose: correction ? "none" : pose,
    zone: correction || roomAt(place) ? zoneOf(place) : claimed,
    updatedAt: now,
    ...(b.emote && EMOTES.includes(b.emote as never) ? { emote: b.emote, emoteAt: now } : {}),
  };

  const since = typeof b.sinceMsg === "number" ? b.sinceMsg : 0;
  const partnerRole = me.role === "host" ? "guest" : "host";
  const [, partnerRows, msgRows, ixRows, rows] = await Promise.all([
    db.insert(presence).values({ playerId: me.id, ...set }).onConflictDoUpdate({ target: presence.playerId, set }),
    db.select({ p: players, at: presence }).from(players).innerJoin(presence, eq(presence.playerId, players.id)).where(eq(players.role, partnerRole)).limit(1),
    since
      ? db.select().from(messages).where(gt(messages.id, since)).orderBy(messages.id).limit(50)
      : db.select().from(messages).orderBy(desc(messages.id)).limit(30).then((r) => r.reverse()),
    db.select().from(interactions)
      .where(and(or(eq(interactions.fromId, me.id), eq(interactions.toId, me.id)), gte(interactions.createdAt, new Date(now.getTime() - 60_000))))
      .orderBy(interactions.id),
    syncRows(),
  ]);

  const mate = partnerRows[0];
  const partnerOut = mate
    ? {
        name: mate.p.name,
        appearance: mate.p.appearance,
        online: now.getTime() - mate.at.updatedAt.getTime() < PARTNER_TIMEOUT_MS,
        x: mate.at.x,
        y: mate.at.y,
        dir: mate.at.dir,
        moving: mate.at.moving,
        pose: mate.at.pose,
        zone: mate.at.zone,
        emote: mate.at.emote,
        emoteAt: mate.at.emoteAt?.getTime() ?? 0,
      }
    : null;
  if (partnerOut?.online) await countSharedMinute(rows, now);

  const rev = revision(rows);
  const inCinema = (p: { x: number; y: number }) => roomAt(p)?.id === "cinema-in";
  const watching = inCinema(place) || (!!partnerOut?.online && inCinema(partnerOut));
  const cinema = await tendCinema(readCinema(rows.find((r) => r.key === CINEMA_KEY)?.value), watching, now.getTime());
  return Response.json({
    t: now.getTime(),
    t1,
    t2: Date.now(),
    correction,
    partner: partnerOut,
    messages: msgRows.map((m) => ({ id: m.id, mine: m.playerId === me.id, text: m.text, at: m.createdAt.getTime() })),
    interactions: ixRows.map((i) => ({
      id: i.id,
      kind: i.kind,
      status: i.status,
      mine: i.fromId === me.id,
      anchorX: i.anchorX,
      anchorY: i.anchorY,
      createdAt: i.createdAt.getTime(),
      resolvedAt: i.resolvedAt?.getTime() ?? null,
    })),
    midnight: midnightState(req, rows),
    rev,
    ...(b.rev === rev ? {} : { world: viewFor(readWorld(rows), me.role as Role) }),
    ...(b.crev === cinema.rev && b.cid === cinema.id ? {} : { cinema: viewCinema(cinema) }),
  });
}
