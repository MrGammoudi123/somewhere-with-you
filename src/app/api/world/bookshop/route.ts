import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { presence, worldState } from "@/db/schema";
import { inGallery } from "@/game/gallery";
import { T } from "@/i18n/tn";
import type { Role } from "@/lib/activities";
import { getMe } from "@/lib/auth";
import { applyBookshop, BOOKSHOP_KEY, emptyBookshop, readBookshop, viewBookshop, type BookshopCmd } from "@/lib/bookshop";
import { galleryUnlocked } from "@/lib/midnight-server";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Shared multiplayer bookshop & stationery store actions. Serialized under advisory lock (735920, 5). */
export async function POST(req: Request) {
  const me = await getMe();
  if (!me) return json({ error: T.err.unauthorized }, 401);
  if (!galleryUnlocked(req)) return json({ error: T.library.locked }, 403);
  const [pos] = await db.select().from(presence).where(eq(presence.playerId, me.id)).limit(1);
  if (!pos || !inGallery(pos)) return json({ error: T.err.far }, 409);

  const cmd = (await req.json().catch(() => null)) as BookshopCmd | null;
  if (!cmd || typeof cmd.type !== "string") return json({ error: T.err.generic }, 400);
  const role = me.role as Role;
  const now = Date.now();

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(735920, 5)`);
    const [row] = await tx.select().from(worldState).where(eq(worldState.key, BOOKSHOP_KEY)).limit(1);
    const state = row ? readBookshop(row.value, now) : emptyBookshop(now);
    const out = applyBookshop(state, cmd, { role, now });
    if (!out.ok) return json({ error: T.err.generic, code: out.error, bookshop: viewBookshop(state) }, 409);
    const value = { value: state, updatedAt: new Date(now) };
    await tx.insert(worldState).values({ key: BOOKSHOP_KEY, ...value }).onConflictDoUpdate({ target: worldState.key, set: value });
    return json({ ok: true, event: out.event, bookshop: viewBookshop(state) });
  });
}
