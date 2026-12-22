import { eq } from "drizzle-orm";
import { db } from "@/db";
import { presence } from "@/db/schema";
import App from "@/components/App";
import type { Info } from "@/components/GameView";
import { ensureSeeded, getMe, getPartner, publicPlayer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();
  const me = await getMe();
  let initial: Info | null = null;
  if (me) {
    const partner = await getPartner(me);
    const [pos] = await db.select().from(presence).where(eq(presence.playerId, me.id)).limit(1);
    initial = {
      me: publicPlayer(me) as Info["me"],
      partner: partner ? { name: partner.name, appearance: partner.appearance, role: partner.role } : null,
      position: pos ? { x: pos.x, y: pos.y, dir: pos.dir as "up" | "down" | "left" | "right" } : null,
    };
  }
  return <App initial={initial} />;
}
