import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";
import { createSession, ensureSeeded, hashSecret, recordFailure, tooManyAttempts } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (tooManyAttempts(ip)) return Response.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { code?: string } | null;
  const rawCode = typeof body?.code === "string" ? body.code : "";
  const code = rawCode.trim();
  if (code.length < 4 || rawCode.length > 80) {
    recordFailure(ip);
    return Response.json({ error: "That invitation is not valid." }, { status: 401 });
  }
  try {
    await ensureSeeded();
    const rows = await db.select().from(players).where(eq(players.inviteHash, hashSecret(code))).limit(1);
    if (!rows[0]) {
      recordFailure(ip);
      return Response.json({ error: "That invitation is not valid." }, { status: 401 });
    }
    await createSession(rows[0].id);
    return Response.json({ ok: true });
  } catch {
    // Do not expose DB errors (which may include hashed query parameters).
    return Response.json({ error: "Invitation service unavailable. Try again later." }, { status: 503 });
  }
}
