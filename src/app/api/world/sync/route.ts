import { desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { messages, players, presence } from "@/db/schema";
import { GALLERY_DOOR, galleryCollides, gallerySpawn, inGallery } from "@/game/gallery";
import { MAP_H, MAP_W, TILE, zoneAt } from "@/game/map";
import { blocked, isSeat, nearestFree, roomAt } from "@/game/rooms";
import { T } from "@/i18n/tn";
import { other, readWorld, viewFor, type Role } from "@/lib/activities";
import { countSharedMinute, revision, syncRows } from "@/lib/activities-server";
import { getMe } from "@/lib/auth";
import { readBookshopRow, tendBookshop } from "@/lib/bookshop-server";
import { viewBookshop } from "@/lib/bookshop";
import { CINEMA_KEY, readCinema, viewCinema } from "@/lib/cinema";
import { tendCinema } from "@/lib/cinema-server";
import { galleryUnlocked, midnightState } from "@/lib/midnight-server";
import { isStaged, REACTION_KEY, readReaction, viewReaction } from "@/lib/reactions";
import { tendReactionRow } from "@/lib/reactions-server";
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
  /** The same for shared reactions. */
  rrev?: number;
  rid?: string;
  /** Bookshop revision the client already holds. */
  brev?: number;
};

const num = (v: unknown, lo: number, hi: number, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
const zoneOf = (p: { x: number; y: number }) => roomAt(p)?.id ?? zoneAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE))?.id ?? "wild";

/**
 * One round-trip per tick: publish my state, receive my partner's state, new chat messages,
 * shared reactions (only when something happened), the shared activities (only when they changed),
 * the cinema screen (only when it changed) and the midnight clock. Everything else that used to poll
 * now rides on this request.
 */
export async function POST(req: Request) {
  const t1 = Date.now(); // with t2, lets the client estimate the server clock
  const [me, rows] = await Promise.all([getMe(), syncRows()]);
  if (!me) return Response.json({ error: T.err.unauthorized }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const now = new Date();
  const acted = readReaction(rows.find((r) => r.key === REACTION_KEY)?.value), staged = isStaged(acted, now.getTime());
  // Holding somebody is only believed while the server knows about it.
  const claim = POSES.includes(b.pose as never) ? (b.pose as string) : "none", pose = claim.includes("-") && !staged ? "none" : claim;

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
  // Nobody stands inside a wall: seats and the server's own plan for a shared reaction are the only exceptions.
  if (!correction && !staged && !isSeat(pos) && blocked(pos)) {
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
  const [, partnerRows, msgRows] = await Promise.all([
    db.insert(presence).values({ playerId: me.id, ...set }).onConflictDoUpdate({ target: presence.playerId, set }),
    db.select({ p: players, at: presence }).from(players).innerJoin(presence, eq(presence.playerId, players.id)).where(eq(players.role, partnerRole)).limit(1),
    since
      ? db.select().from(messages).where(gt(messages.id, since)).orderBy(messages.id).limit(50)
      : db.select().from(messages).orderBy(desc(messages.id)).limit(30).then((r) => r.reverse()),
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
  const mine = me.role as Role;
  const reaction = mate ? await tendReactionRow(acted, { [mine]: true, [other(mine)]: partnerOut!.online } as Record<Role, boolean>, { [mine]: me.id, [other(mine)]: mate.p.id } as Record<Role, number>, now.getTime()) : acted;

  const rev = revision(rows);
  const inCinema = (p: { x: number; y: number }) => roomAt(p)?.id === "cinema-in";
  const watching = inCinema(place) || (!!partnerOut?.online && inCinema(partnerOut));
  const cinema = await tendCinema(readCinema(rows.find((r) => r.key === CINEMA_KEY)?.value), watching, now.getTime());
  const shopping = inGallery(place) || (!!partnerOut?.online && inGallery(partnerOut));
  const bookshop = shopping ? await tendBookshop(await readBookshopRow(), true, now.getTime()) : null;
  return Response.json({
    t: now.getTime(),
    t1,
    t2: Date.now(),
    correction,
    partner: partnerOut,
    messages: msgRows.map((m) => ({ id: m.id, mine: m.playerId === me.id, text: m.text, at: m.createdAt.getTime() })),
    interactions: [], // a tab from before M007.4 may still be open; it has nothing to do here
    midnight: midnightState(req, rows),
    rev,
    ...(b.rev === rev ? {} : { world: viewFor(readWorld(rows), me.role as Role) }),
    ...(b.crev === cinema.rev && b.cid === cinema.id ? {} : { cinema: viewCinema(cinema) }),
    ...(b.rrev === reaction.rev && (b.rid ?? "") === reaction.id ? {} : { reaction: viewReaction(reaction) }),
    ...(bookshop && b.brev !== bookshop.rev ? { bookshop: viewBookshop(bookshop) } : {}),
  });
}
