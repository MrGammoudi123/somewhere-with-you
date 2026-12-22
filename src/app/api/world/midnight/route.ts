import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { presence, worldState } from "@/db/schema";
import { getMe } from "@/lib/auth";
import { MIDNIGHT_AT, REHEARSAL_MS, rehearsalAllowed, type MidnightState, type Role } from "@/lib/midnight";

export const dynamic = "force-dynamic";
const keys = { host: "m007:2027:lantern:host", guest: "m007:2027:lantern:guest" };
type Rehearsal = { at: number | null; lit: Record<Role, boolean> };
const runtime = globalThis as typeof globalThis & { __swyMidnightRehearsal?: Rehearsal };
function rehearsal() {
  return runtime.__swyMidnightRehearsal ??= { at: null, lit: { host: false, guest: false } };
}
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
async function state(req: Request): Promise<MidnightState> {
  if (rehearsalAllowed(process.env, req.url)) {
    const r = rehearsal();
    return { mode: "rehearsal", realAt: MIDNIGHT_AT, eventAt: r.at, serverNow: Date.now(), lit: { ...r.lit } };
  }
  const rows = await db.select({ key: worldState.key }).from(worldState).where(inArray(worldState.key, Object.values(keys)));
  return { mode: "live", realAt: MIDNIGHT_AT, eventAt: MIDNIGHT_AT, serverNow: Date.now(),
    lit: { host: rows.some(r => r.key === keys.host), guest: rows.some(r => r.key === keys.guest) } };
}
export async function GET(req: Request) {
  if (!await getMe()) return json({ error: "Unauthorized" }, 401);
  return json(await state(req));
}
export async function POST(req: Request) {
  const me = await getMe();
  if (!me || (me.role !== "host" && me.role !== "guest")) return json({ error: "Unauthorized" }, 401);
  const body = await req.json().catch(() => null) as { action?: unknown } | null;
  const isRehearsal = rehearsalAllowed(process.env, req.url);
  if (body?.action === "start") {
    if (!isRehearsal || me.role !== "host") return json({ error: "Rehearsal is not available." }, 403);
    const r = rehearsal();
    // One shared target per local server run. Repeated clicks do not reset it.
    r.at ??= Date.now() + REHEARSAL_MS;
    return json(await state(req));
  }
  if (body?.action !== "light") return json({ error: "Unknown action." }, 400);
  const eventAt = isRehearsal ? rehearsal().at : MIDNIGHT_AT;
  if (eventAt === null || Date.now() >= eventAt) return json({ error: "The lantern ceremony has ended or has not begun." }, 409);
  const [pos] = await db.select().from(presence).where(eq(presence.playerId, me.id));
  // Actual last synced coordinates around the central bridge, not a client zone string.
  if (!pos || Date.now() - pos.updatedAt.getTime() > 10_000 ||
      pos.x < 28 * 16 || pos.x >= 32 * 16 || pos.y < 35 * 16 || pos.y >= 41 * 16) {
    return json({ error: "Walk to the bridge to light your lantern." }, 409);
  }
  if (Date.now() >= eventAt) return json({ error: "The ceremony has ended." }, 409);
  if (isRehearsal) rehearsal().lit[me.role] = true;
  else await db.insert(worldState).values({ key: keys[me.role], value: true }).onConflictDoNothing();
  return json(await state(req));
}
