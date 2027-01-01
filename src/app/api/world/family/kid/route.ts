import { getPlayer } from "@/lib/auth";
import { childReleasedNow } from "@/m020/server/family";
import { KID_BUNDLE } from "@/m020/server/kid-bundle.generated";

export const dynamic = "force-dynamic";

/** The approved little girl is delivered only to a signed-in member, and only after her reveal. */
export async function GET() {
  const me = await getPlayer();
  if (!me || !(await childReleasedNow())) return new Response("", { status: me ? 403 : 401, headers: { "Cache-Control": "no-store" } });
  return new Response(KID_BUNDLE, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "private, no-store" } });
}
