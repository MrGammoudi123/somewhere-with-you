import { and, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { interactions, presence } from "@/db/schema";
import { getMe, getPartner } from "@/lib/auth";
import { INTERACT_RANGE, INTERACT_TTL_MS, PARTNER_TIMEOUT_MS } from "@/lib/world";

export const dynamic = "force-dynamic";

type Body = { action?: "request" | "respond"; kind?: string; id?: number; accept?: boolean };

/** Couple interactions require the other player's consent. */
export async function POST(req: Request) {
  const me = await getMe();
  if (!me) return Response.json({ error: "unauthorized" }, { status: 401 });
  const partner = await getPartner(me);
  if (!partner) return Response.json({ error: "Mafamech partner m3ak tawa." }, { status: 400 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const fresh = new Date(Date.now() - INTERACT_TTL_MS);

  if (b.action === "request") {
    if (b.kind !== "hug" && b.kind !== "hands") return Response.json({ error: "bad kind" }, { status: 400 });
    const [mine] = await db.select().from(presence).where(eq(presence.playerId, me.id)).limit(1);
    const [theirs] = await db.select().from(presence).where(eq(presence.playerId, partner.id)).limit(1);
    if (!mine || !theirs || Date.now() - theirs.updatedAt.getTime() > PARTNER_TIMEOUT_MS)
      return Response.json({ error: `${partner.name} mouch hna tawa.` }, { status: 409 });
    if (Math.hypot(mine.x - theirs.x, mine.y - theirs.y) > INTERACT_RANGE)
      return Response.json({ error: "Waslou 9rib chwaya." }, { status: 409 });
    const pending = await db
      .select({ id: interactions.id })
      .from(interactions)
      .where(and(eq(interactions.status, "pending"), gte(interactions.createdAt, fresh)))
      .limit(1);
    if (pending.length) return Response.json({ error: "Fama haja mestenya jawab 9bal." }, { status: 409 });
    const [row] = await db.insert(interactions).values({ kind: b.kind, fromId: me.id, toId: partner.id }).returning();
    return Response.json({ ok: true, id: row.id });
  }

  if (b.action === "respond" && typeof b.id === "number") {
    const [ix] = await db.select().from(interactions).where(eq(interactions.id, b.id)).limit(1);
    if (!ix || ix.toId !== me.id || ix.status !== "pending" || ix.createdAt < fresh)
      return Response.json({ error: "El talab ma ba9ech sa7i7." }, { status: 409 });
    let anchorX: number | null = null;
    let anchorY: number | null = null;
    if (b.accept) {
      const [init] = await db.select().from(presence).where(eq(presence.playerId, ix.fromId)).limit(1);
      anchorX = Math.round(init?.x ?? 0);
      anchorY = Math.round(init?.y ?? 0);
    }
    await db
      .update(interactions)
      .set({ status: b.accept ? "accepted" : "declined", anchorX, anchorY, resolvedAt: new Date() })
      .where(eq(interactions.id, ix.id));
    return Response.json({ ok: true });
  }
  return Response.json({ error: "bad request" }, { status: 400 });
}
