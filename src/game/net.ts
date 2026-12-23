import { liveRequest, type GameRequest } from "@/lib/request";
import type { Dir, GameBridge, PartnerState } from "./bridge";
import type { CoopSnapshot } from "@/lib/coop-server";
import { play as sfx } from "./sfx";
import { T, fill } from "@/lib/i18n";

export type ChatMsg = { id: number; mine: boolean; text: string; at: number };
export type Prompt = { id: number; kind: "hug" | "hands"; from: string };

type Ix = { id: number; kind: "hug" | "hands"; status: string; mine: boolean; anchorX: number | null; anchorY: number | null; createdAt: number; resolvedAt: number | null };

export type NetHandlers = {
  onStatus(s: "online" | "reconnecting"): void;
  onMessages(m: ChatMsg[]): void;
  onPrompt(p: Prompt | null): void;
  onToast(t: string): void;
  onUnauthorized(): void;
  onCoop(s: CoopSnapshot): void;
};

/**
 * Realtime transport. Today: short-interval HTTPS sync against the Next.js API + PostgreSQL.
 * The class is the only thing that knows this, so it can be swapped for a Colyseus room
 * (see docs/ARCHITECTURE.md, ADR-002) without touching game or HUD code.
 */
export class NetClient {
  private running = false;
  private sinceMsg = 0;
  private firstSync = true;
  private handled = new Set<string>();
  private pendingEmote: string | null = null;
  private fails = 0;

  constructor(private bridge: GameBridge, private h: NetHandlers, private request: GameRequest = liveRequest) {}

  sendEmote(e: string) {
    this.pendingEmote = e;
  }

  start() {
    this.running = true;
    void this.loop();
  }
  stop() {
    this.running = false;
  }

  private async loop() {
    while (this.running) {
      let delay = 110;
      try {
        await this.tick();
        if (this.fails) this.h.onStatus("online");
        this.fails = 0;
        delay = this.bridge.local.moving || this.bridge.partner?.moving ? 100 : 240;
      } catch (e) {
        if (e instanceof Error && e.message === "401") {
          this.h.onUnauthorized();
          return;
        }
        if (++this.fails >= 2) this.h.onStatus("reconnecting");
        delay = Math.min(4000, 600 * this.fails);
      }
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  /**
   * Co-op snapshots arrive with every sync. A stage or coffee count that goes up since the
   * last snapshot is celebrated on both screens, so the reward is shared even if only one
   * player's press completed the step.
   */
  private applyCoop(next: CoopSnapshot | undefined) {
    if (!next) return;
    const prev = this.bridge.coop;
    this.bridge.coop = next;
    this.h.onCoop(next);
    if (!prev || this.firstSync) return;
    if (next.garden.stage > prev.garden.stage) this.bridge.scene?.coopFx("garden", next.garden.stage);
    if (next.coffee.count > prev.coffee.count) this.bridge.scene?.coopFx("coffee", next.coffee.count);
  }

  private async tick() {
    const l = this.bridge.local;
    const emote = this.pendingEmote;
    this.pendingEmote = null;
    const res = await this.request("/api/world/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...l, emote, sinceMsg: this.sinceMsg }),
      cache: "no-store",
    });
    if (res.status === 401) throw new Error("401");
    if (!res.ok) {
      if (emote) this.pendingEmote = emote;
      throw new Error(String(res.status));
    }
    const d = (await res.json()) as { t: number; partner: PartnerState | null; messages: ChatMsg[]; interactions: Ix[]; coop: CoopSnapshot; correction?: { x: number; y: number; dir: Dir } | null };
    this.bridge.partner = d.partner;
    // A stale response from the previous room must not yank a player back after a transition.
    if (d.correction && this.bridge.local.zone === l.zone)
      this.bridge.scene?.teleport(d.correction.x, d.correction.y, d.correction.dir);

    this.applyCoop(d.coop);

    if (d.messages.length) {
      this.sinceMsg = d.messages[d.messages.length - 1].id;
      if (!this.firstSync) for (const m of d.messages) if (!m.mine) { this.bridge.scene?.showBubble(false, m.text); sfx("pop"); }
      this.h.onMessages(d.messages);
    }

    let prompt: Prompt | null = null;
    for (const ix of d.interactions) {
      const key = `${ix.id}:${ix.status}`;
      if (ix.status === "pending" && !ix.mine && d.t - ix.createdAt < 30_000) {
        prompt = { id: ix.id, kind: ix.kind, from: d.partner?.name ?? "Your partner" };
      }
      if (this.handled.has(key) || ix.status === "pending") continue;
      this.handled.add(key);
      if (this.firstSync) continue;
      if (ix.status === "accepted" && ix.resolvedAt && d.t - ix.resolvedAt < 15_000 && ix.anchorX != null && ix.anchorY != null) {
        this.bridge.scene?.playCouple(ix.kind, ix.mine, ix.anchorX, ix.anchorY);
      } else if (ix.status === "declined" && ix.mine) {
        this.h.onToast(fill(T.hud.toastDeclined, { name: d.partner?.name ?? "" }));
      }
    }
    this.h.onPrompt(prompt);
    this.firstSync = false;
  }
}
