import { gameRequest } from "@/lib/game-request";
import { T } from "@/i18n/tn";
import type { Act, WorldView } from "@/lib/activities";
import type { MidnightState } from "@/lib/midnight";
import type { CoupleKind, Dir, GameBridge, PartnerState } from "./bridge";
import { inGallery } from "./gallery";

export type ChatMsg = { id: number; mine: boolean; text: string; at: number };
export type Prompt = { id: number; kind: CoupleKind };

type Ix = { id: number; kind: CoupleKind; status: string; mine: boolean; anchorX: number | null; anchorY: number | null; createdAt: number; resolvedAt: number | null };
type SyncReply = {
  t: number; partner: PartnerState | null; messages: ChatMsg[]; interactions: Ix[];
  correction?: { x: number; y: number; dir: Dir } | null; midnight: MidnightState; rev: number; world?: WorldView;
};

export type NetHandlers = {
  onStatus(s: "online" | "reconnecting"): void;
  onMessages(m: ChatMsg[]): void;
  onPrompt(p: Prompt | null): void;
  onToast(t: string): void;
  onUnauthorized(): void;
};

/** Delay until the next sync, in ms. Fast while anything moves, slow when nobody would notice. */
export function syncDelay(s: { moving: boolean; partnerOnline: boolean; hidden: boolean; quietMs: number }): number {
  if (s.hidden) return 3000; // still inside the 8 s presence window
  if (s.moving) return 100;
  if (!s.partnerOnline) return s.quietMs < 5000 ? 1000 : 2000;
  return s.quietMs < 4000 ? 250 : s.quietMs < 20_000 ? 500 : 900;
}

/**
 * Realtime transport: one adaptive HTTPS sync against Next.js + PostgreSQL carries presence, chat,
 * consent requests, shared activities and the midnight clock. Local actions wake it immediately,
 * so slowing down while idle never delays what this player does.
 */
export class NetClient {
  private running = false;
  private sinceMsg = 0;
  private firstSync = true;
  private handled = new Set<string>();
  private pendingEmote: string | null = null;
  private fails = 0;
  private lastActivity = 0;
  private wakeUp: (() => void) | null = null;

  constructor(private bridge: GameBridge, private h: NetHandlers) {}

  sendEmote(e: string) {
    this.pendingEmote = e;
    this.wake();
  }
  /** Something just happened here: publish now and stay responsive for a while. */
  wake = () => {
    this.lastActivity = performance.now();
    if (!this.fails) this.wakeUp?.();
  };

  start() {
    this.running = true;
    this.lastActivity = performance.now();
    this.bridge.wake = this.wake;
    document.addEventListener("visibilitychange", this.onVisible);
    void this.loop();
  }
  stop() {
    this.running = false;
    document.removeEventListener("visibilitychange", this.onVisible);
    this.wakeUp?.();
  }
  private onVisible = () => { if (!document.hidden) this.wake(); };

  /** Send an activity intention. The reply already carries the new shared state. */
  async act(a: Act): Promise<{ ok: boolean; event?: string; error?: string }> {
    this.lastActivity = performance.now();
    try {
      const r = await gameRequest("/api/world/act", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(a) });
      const d = (await r.json()) as { ok?: boolean; event?: string; error?: string; world?: WorldView };
      if (d.world) this.bridge.setWorld(d.world);
      return { ok: r.ok, event: d.event, error: d.error ?? (r.ok ? undefined : T.err.generic) };
    } catch {
      return { ok: false, error: T.err.offline };
    }
  }

  private async loop() {
    while (this.running) {
      let delay = 250;
      const began = performance.now();
      try {
        await this.tick();
        if (this.fails) this.h.onStatus("online");
        this.fails = 0;
        const p = this.bridge.partner;
        const moving = this.bridge.local.moving || (!!p?.online && p.moving);
        if (moving) this.lastActivity = performance.now();
        delay = syncDelay({ moving, partnerOnline: !!p?.online, hidden: document.hidden, quietMs: performance.now() - this.lastActivity });
      } catch (e) {
        if (e instanceof Error && e.message === "401") {
          this.h.onUnauthorized();
          return;
        }
        if (++this.fails >= 2) this.h.onStatus("reconnecting");
        delay = Math.min(4000, 600 * this.fails);
      }
      await new Promise<void>((r) => {
        const t = setTimeout(r, delay);
        // A wake can shorten the wait but never exceed the moving rate.
        this.wakeUp = () => { clearTimeout(t); setTimeout(r, Math.max(0, 90 - (performance.now() - began))); };
      });
      this.wakeUp = null;
    }
  }

  private async tick() {
    const l = this.bridge.local;
    const emote = this.pendingEmote;
    this.pendingEmote = null;
    const sent = performance.now();
    let res: Response;
    try {
      res = await gameRequest("/api/world/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ x: Math.round(l.x * 100) / 100, y: Math.round(l.y * 100) / 100, dir: l.dir, moving: l.moving, pose: l.pose, zone: l.zone, emote, sinceMsg: this.sinceMsg, rev: this.bridge.worldRev }),
        cache: "no-store",
      });
    } catch (e) {
      this.pendingEmote ??= emote;
      throw e;
    }
    if (res.status === 401) throw new Error("401");
    if (!res.ok) {
      this.pendingEmote ??= emote;
      throw new Error(String(res.status));
    }
    const d = (await res.json()) as SyncReply;
    const b = this.bridge;
    b.syncClock(d.t, performance.now() - sent);
    b.partner = d.partner;
    b.onMidnight(d.midnight);
    if (d.world) b.setWorld(d.world, d.rev);
    else b.worldRev = d.rev;
    // A stale response from the previous room must not yank a player back after a transition.
    if (d.correction && b.local.zone === l.zone && inGallery(b.local) === inGallery(l)) b.scene?.teleport(d.correction.x, d.correction.y, d.correction.dir);

    if (d.messages.length) {
      this.sinceMsg = d.messages[d.messages.length - 1].id;
      if (!this.firstSync) for (const m of d.messages) if (!m.mine) b.scene?.showBubble(false, m.text);
      this.h.onMessages(d.messages);
      this.lastActivity = performance.now();
    }

    let prompt: Prompt | null = null;
    for (const ix of d.interactions) {
      const key = `${ix.id}:${ix.status}`;
      if (ix.status === "pending") {
        this.lastActivity = performance.now(); // someone is waiting: answer quickly
        if (!ix.mine && d.t - ix.createdAt < 30_000) prompt = { id: ix.id, kind: ix.kind };
        continue;
      }
      if (this.handled.has(key)) continue;
      this.handled.add(key);
      if (this.firstSync) continue;
      if (ix.status === "accepted" && ix.resolvedAt && d.t - ix.resolvedAt < 15_000 && ix.anchorX != null && ix.anchorY != null) {
        if (ix.mine) this.h.onToast(""); // the wait is over
        b.scene?.playCouple(ix.kind, ix.mine, ix.anchorX, ix.anchorY, ix.resolvedAt);
      } else if (ix.status === "declined" && ix.mine) {
        this.h.onToast(T.actions.later);
      }
    }
    this.h.onPrompt(prompt);
    this.firstSync = false;
  }
}
