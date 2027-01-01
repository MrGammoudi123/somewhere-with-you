import { destroySession, getPlayer } from "@/lib/auth";
import { childLeft } from "@/m020/server/info";
import { crossSite, refused } from "@/lib/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (crossSite(req)) return refused();
  const me = await getPlayer().catch(() => null);
  if (me?.role === "sister") await childLeft(me.id);
  await destroySession();
  return Response.json({ ok: true });
}
