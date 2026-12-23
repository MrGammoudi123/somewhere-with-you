import { getMe } from "@/lib/auth";
import { runCoopAction, type CoopAction } from "@/lib/coop-server";

export const dynamic = "force-dynamic";

const ACTIONS: CoopAction[] = ["plant", "water", "coffee", "answer", "nextQuestion"];

/**
 * Cooperative activities (garden watering, café coffee, question of the night).
 * Nothing here sends chat messages or speaks for either player.
 */
export async function POST(req: Request) {
  const me = await getMe();
  if (!me) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { action?: unknown; text?: unknown } | null;
  if (!body || typeof body.action !== "string" || !ACTIONS.includes(body.action as CoopAction)) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const result = await runCoopAction(me, body.action as CoopAction, body.text);
  if (!result.ok) return Response.json({ error: result.error, snapshot: result.snapshot ?? null }, { status: result.status });
  return Response.json({ ok: true, completed: result.completed, snapshot: result.snapshot });
}
