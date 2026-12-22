import { and, desc, eq, gt, gte, or } from "drizzle-orm";
import { db } from "@/db";
import { interactions, messages, presence } from "@/db/schema";
import { getMe, getPartner } from "@/lib/auth";
import { DIRS, EMOTES, PARTNER_TIMEOUT_MS, POSES, ZONE_IDS } from "@/lib/world";
import { MAP_H, MAP_W, TILE } from "@/game/map";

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
};

const num = (v: unknown, lo: number, hi: number, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);

/**
 * One round-trip per tick: publish my state, receive my partner's state, new chat
 * messages and couple-interaction updates. (Transport is swappable for Colyseus later.)
 */
export async function POST(req: Request) {
  const me = await getMe();
  if (!me) return Response.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const now = new Date();

  const set = {
    x: num(b.x, 0, MAP_W * TILE, 0),
    y: num(b.y, 0, MAP_H * TILE, 0),
    dir: DIRS.includes(b.dir as never) ? (b.dir as string) : "down",
    moving: !!b.moving,
    pose: POSES.includes(b.pose as never) ? (b.pose as string) : "none",
    zone: ZONE_IDS.includes(b.zone as never) ? (b.zone as string) : "wild",
    updatedAt: now,
    ...(b.emote && EMOTES.includes(b.emote as never) ? { emote: b.emote, emoteAt: now } : {}),
  };
  await db
    .insert(presence)
    .values({ playerId: me.id, ...set })
    .onConflictDoUpdate({ target: presence.playerId, set });

  const partner = await getPartner(me);
  let partnerOut = null;
  if (partner) {
    const [pp] = await db.select().from(presence).where(eq(presence.playerId, partner.id)).limit(1);
    if (pp) {
      partnerOut = {
        name: partner.name,
        appearance: partner.appearance,
        online: now.getTime() - pp.updatedAt.getTime() < PARTNER_TIMEOUT_MS,
        x: pp.x,
        y: pp.y,
        dir: pp.dir,
        moving: pp.moving,
        pose: pp.pose,
        zone: pp.zone,
        emote: pp.emote,
        emoteAt: pp.emoteAt?.getTime() ?? 0,
      };
    }
  }

  const since = typeof b.sinceMsg === "number" ? b.sinceMsg : 0;
  const msgRows = since
    ? await db.select().from(messages).where(gt(messages.id, since)).orderBy(messages.id).limit(50)
    : (await db.select().from(messages).orderBy(desc(messages.id)).limit(30)).reverse();

  const ixRows = await db
    .select()
    .from(interactions)
    .where(and(or(eq(interactions.fromId, me.id), eq(interactions.toId, me.id)), gte(interactions.createdAt, new Date(now.getTime() - 60_000))))
    .orderBy(interactions.id);

  return Response.json({
    t: now.getTime(),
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
  });
}
