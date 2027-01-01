/** What the third account is told at sign-in, and what happens when she leaves. */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { presence } from "@/db/schema";
import type { Info } from "@/components/GameView";
import type { Me } from "@/lib/auth";
import { childReleasedNow, everyone, inBed, rejoinSpot } from "./family";

export async function childInfo(me: Me): Promise<Info> {
  const now = Date.now(), released = await childReleasedNow(), both = await everyone(), bed = await inBed(now);
  const at = both.find((r) => r.p.id === me.id)?.at;
  let position: Info["position"] = at ? { x: at.x, y: at.y, dir: at.dir as "down" } : null;
  const beside = rejoinSpot(at ?? null, both, bed, now);
  if (beside) position = { ...beside, dir: "down" };
  return {
    // "guest" is only the drawing seat on her screen. Every permission is decided by the server from her session.
    me: { id: me.id, role: "guest", name: me.name, appearance: me.appearance, onboarded: true },
    partner: null,
    position,
    child: { released },
  };
}

/** Signing out is immediate: the autonomous behaviour resumes without waiting for a timeout. */
export async function childLeft(id: number) {
  await db.update(presence).set({ updatedAt: new Date(0), moving: false, pose: "none" }).where(eq(presence.playerId, id));
}
