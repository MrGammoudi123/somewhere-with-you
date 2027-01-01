import { T } from "@/i18n/tn";
import { getPlayer } from "@/lib/auth";
import { crossSite, refused } from "@/lib/guard";
import { childSync } from "@/m020/server/child";
import { childReleasedNow, command, everyone, inBed, viewFamily } from "@/m020/server/family";
import { parseCommand, type Member } from "@/m020/shared";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const WHY = { far: "Come a little closer first.", busy: "One thing at a time.", offline: "Not available right now.", stale: "That moment has passed.", bad: "That is not possible." };

/**
 * The only world endpoint the third account can use. Her position and the couple's family moments
 * go through here; every private endpoint refuses her session.
 */
export async function POST(req: Request) {
  const t1 = Date.now();
  if (crossSite(req)) return refused();
  const me = await getPlayer();
  if (!me) return json({ error: T.err.unauthorized }, 401);
  const input = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const released = await childReleasedNow();
  const actor = me.role as Member;

  if (input.cmd !== undefined) {
    const cmd = parseCommand(input.cmd);
    if (!cmd) return json({ error: T.err.generic }, 400);
    if (!released) return json({ error: WHY.offline, code: "offline" }, 409);
    const both = await everyone(), now = Date.now();
    const out = await command(cmd, actor, both, now);
    const family = viewFamily(actor, both, out.state, released, await inBed(now), now);
    return out.ok ? json({ ok: true, family }) : json({ error: WHY[out.code], code: out.code, family }, 409);
  }

  // The couple's positions travel on their own sync; only commands come from them here.
  if (actor !== "sister") return json({ error: T.err.generic }, 400);
  return json(await childSync(req, me, input, released, t1));
}
