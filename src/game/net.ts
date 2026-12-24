import { gameRequest } from "@/lib/game-request";
import { T } from "@/i18n/tn";
import type { Act, WorldView } from "@/lib/activities";
import type { BookshopCmd, BookshopView } from "@/lib/bookshop";
import { WATCH_SYNC_MS, type CinemaCommand, type CinemaView } from "@/lib/cinema";
import type { MidnightState } from "@/lib/midnight";
import type { ReactionCommand, ReactionView } from "@/lib/reactions";
import type { Dir, GameBridge, PartnerState } from "./bridge";
import { inGallery } from "./gallery";
import type { Sent } from "./reaction-link";

export type ChatMsg = { id: number; mine: boolean; text: string; at: number };

type SyncReply = {
  t: number; partner: PartnerState | null; messages: ChatMsg[];
  correction?: { x: number; y: number; dir: Dir } | null; midnight: MidnightState; rev: number; world?: WorldView;
  t1?: number; t2?: number; cinema?: CinemaView; reaction?: ReactionView; bookshop?: BookshopView;
};
type ReactReply = { ok?: boolean; error?: string; code?: string; reaction?: ReactionView; t1?: number; t2?: number };
type CinemaReply = { ok?: boolean; error?: string; code?: string; cinema?: CinemaView; t1?: number; t2?: number };
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Unique per press; a retry reuses it, so the server never does the same thing twice. */
const commandId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export type NetHandlers = {
  onStatus(s: "online" | "reconnecting"): void;
  onMessages(m: ChatMsg[]): void;
  onUnauthorized(): void;
};

/** While somebody waits for an answer, or both are in the middle of something: "stop" must not take long to arrive. */
export const REACT_SYNC_MS = 350;
/** Delay until the next sync, in ms. Fast while anything moves, slow when nobody would notice. */
export function syncDelay(s: { moving: boolean; partnerOnline: boolean; hidden: boolean; quietMs: number; watching?: boolean; reacting?: boolean; shopping?: boolean }): number {
  if (s.hidden) return 3000; // still inside the 8 s presence window
  if (s.moving) return 100;
  const calm = !s.partnerOnline ? (s.quietMs < 5000 ? 1000 : 2000) : s.quietMs < 4000 ? 250 : s.quietMs < 20_000 ? 500 : 900;
  // In front of the screen, the partner's pause or seek should not take long to arrive.
  return Math.min(calm, s.watching ? WATCH_SYNC_MS : Infinity, s.reacting ? REACT_SYNC_MS : Infinity, s.shopping ? 400 : Infinity);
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
    this.bridge.reaction.send = (cmd) => this.react(cmd);
    document.addEventListener("visibilitychange", this.onVisible);
    window.addEventListener("online", this.onOnline);
    void this.loop();
  }
  stop() {
    this.running = false;
    document.removeEventListener("visibilitychange", this.onVisible);
    window.removeEventListener("online", this.onOnline);
    this.wakeUp?.();
  }
  private onVisible = () => { if (!document.hidden) this.wake(); };
  /** The connection is back: do not sit out the pause between two attempts. */
  private onOnline = () => { this.lastActivity = performance.now(); this.wakeUp?.(); };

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

  /** Send a bookshop & stationery store action. Reply carries the updated shared state. */
  async bookshop(cmd: BookshopCmd): Promise<{ ok: boolean; event?: string; code?: string; error?: string; amount?: number }> {
    this.lastActivity = performance.now();
    try {
      const r = await gameRequest("/api/world/bookshop", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cmd) });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; event?: string; code?: string; error?: string; bookshop?: BookshopView };
      if (d.bookshop) this.bridge.bookshop.apply(d.bookshop);
      this.wake();
      return { ok: r.ok, event: d.event, code: d.code, amount: d.bookshop?.lastEvent?.amount, error: r.ok ? undefined : d.error ?? T.err.generic };
    } catch {
      return { ok: false, error: T.err.offline };
    }
  }

  /**
   * Invite, answer, cancel, stop or lead. Carries where this player stands right now, and retries once
   * with the same id, so a dropped reply never asks twice.
   */
  async react(cmd: ReactionCommand): Promise<Sent> {
    this.lastActivity = performance.now();
    const b = this.bridge, wire = cmd.type === "invite" ? { action: "request", kind: cmd.kind } : cmd.type === "answer" ? { action: "respond", id: cmd.id, accept: cmd.accept } : { action: cmd.type, id: cmd.id };
    const cmdId = commandId();
    for (let attempt = 0; ; attempt++) {
      try {
        const sent = performance.now();
        const r = await gameRequest("/api/world/interact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...wire, cmdId, x: b.local.x, y: b.local.y }) });
        const received = performance.now();
        if (r.status >= 500 && attempt === 0) { await pause(600); continue; }
        const d = (await r.json().catch(() => ({}))) as ReactReply;
        if (d.t1 && d.t2) b.cinema.clock.add(sent, d.t1, d.t2, received);
        if (d.reaction) b.reaction.apply(d.reaction);
        this.wake();
        return { ok: r.ok, code: d.code, error: r.ok ? undefined : d.error ?? T.err.generic };
      } catch {
        if (attempt === 0) { await pause(600); continue; }
        return { ok: false, error: T.err.offline };
      }
    }
  }

  /** A button on the shared screen. Retries once with the same id after a dropped request. */
  async cinema(cmd: CinemaCommand): Promise<{ ok: boolean; error?: string; code?: string }> {
    this.lastActivity = performance.now();
    const link = this.bridge.cinema;
    const body = JSON.stringify({ cmd, cmdId: commandId(), baseRev: link.view?.rev ?? 0 });
    for (let attempt = 0; ; attempt++) {
      try {
        const sent = performance.now();
        const r = await gameRequest("/api/world/cinema", { method: "POST", headers: { "content-type": "application/json" }, body });
        const received = performance.now();
        if (r.status >= 500 && attempt === 0) { await pause(700); continue; }
        const d = (await r.json().catch(() => ({}))) as CinemaReply;
        if (d.t1 && d.t2) link.clock.add(sent, d.t1, d.t2, received);
        if (d.cinema) link.apply(d.cinema);
        // Just walked in and the position is not stored yet: publish it and try once more.
        if (d.code === "far" && attempt === 0) { this.wake(); await pause(450); continue; }
        this.wake();
        return { ok: r.ok, code: d.code, error: r.ok ? undefined : d.error ?? T.err.generic };
      } catch {
        if (attempt === 0) { await pause(700); continue; }
        return { ok: false, error: T.err.cinemaOffline };
      }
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
        const watching = this.bridge.local.zone === "cinema-in" && !!this.bridge.cinema.view?.show;
        delay = syncDelay({ moving, partnerOnline: !!p?.online, hidden: document.hidden, quietMs: performance.now() - this.lastActivity, watching, reacting: !!this.bridge.reaction.view?.ask || !!this.bridge.reaction.duet?.endAt, shopping: this.bridge.local.zone === "gallery" });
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
    const l = this.bridge.local, screen = this.bridge.cinema.view, together = this.bridge.reaction.view;
    const emote = this.pendingEmote;
    this.pendingEmote = null;
    const sent = performance.now();
    let res: Response;
    try {
      res = await gameRequest("/api/world/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ x: Math.round(l.x * 100) / 100, y: Math.round(l.y * 100) / 100, dir: l.dir, moving: l.moving, pose: l.pose, zone: l.zone, emote, sinceMsg: this.sinceMsg, rev: this.bridge.worldRev, crev: screen ? screen.rev : -1, cid: screen?.id, rrev: together ? together.rev : -1, rid: together?.id, brev: this.bridge.bookshop.view ? this.bridge.bookshop.view.rev : -1 }),
        cache: "no-store",
      });
    } catch (e) {
      this.pendingEmote ??= emote;
      throw e;
    }
    const received = performance.now();
    if (res.status === 401) throw new Error("401");
    if (!res.ok) {
      this.pendingEmote ??= emote;
      throw new Error(String(res.status));
    }
    const d = (await res.json()) as SyncReply;
    const b = this.bridge;
    b.syncedAt = received;
    b.syncClock(d.t, performance.now() - sent);
    if (d.t1 && d.t2) b.cinema.clock.add(sent, d.t1, d.t2, received);
    if (d.cinema && b.cinema.apply(d.cinema)) this.lastActivity = performance.now();
    if (d.bookshop && b.bookshop.apply(d.bookshop)) this.lastActivity = performance.now();
    b.partner = d.partner;
    if (d.reaction && b.reaction.apply(d.reaction)) this.lastActivity = performance.now();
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

    this.firstSync = false;
  }
}
