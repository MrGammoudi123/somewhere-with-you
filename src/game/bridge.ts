import type { Appearance } from "@/db/schema";
import { emptyWorld, viewFor, type Role, type WorldView } from "@/lib/activities";
import type { MidnightState } from "@/lib/midnight";
import { CinemaLink } from "./cinema-link";
import type { Action, RoomId } from "./rooms";

export type Dir = "up" | "down" | "left" | "right";

export const EMOJI: Record<string, string> = { wave: "👋", heart: "❤️", laugh: "😂", flower: "🌸", sparkle: "✨", sleepy: "💤", popcorn: "🍿" };

export type LocalState = {
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  pose: string;
  zone: string;
};

export type PartnerState = {
  name: string;
  appearance: Appearance;
  online: boolean;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  pose: string;
  zone: string;
  emote: string | null;
  emoteAt: number;
};

export type CoupleKind = "hug" | "hands" | "dance" | "flower";

/** What the HUD needs to know about the scene; recomputed by the game loop, read a few times per second. */
export type HudState = {
  action: Action | null;
  near: boolean;
  sitting: boolean;
  bothSitting: boolean;
  linked: boolean;
  canSit: boolean; // an empty seat is within reach
  star: number; // id of the shooting star currently (or just) visible, 0 if none
};

/**
 * Shared mutable state between React (HUD / networking) and the Phaser scene.
 * Keeping it a plain object means the game loop never waits for React renders.
 */
export class GameBridge {
  local: LocalState;
  partner: PartnerState | null = null;
  joystick = { x: 0, y: 0 };
  hourOverride: number | null = null;
  midnight: { lit: { host: boolean; guest: boolean }; celebration: boolean; nightfall: boolean } = {
    lit: { host: false, guest: false }, celebration: false, nightfall: false,
  };
  galleryUnlocked = false;
  /** An open card, panel or finale: movement and shortcuts pause. */
  uiOpen = false;
  finaleOpen = false;
  hud: HudState = { action: null, near: false, sitting: false, bothSitting: false, linked: false, canSit: false, star: 0 };

  /** Midnight Cinema: the shared screen, and what the scene knows about it. */
  readonly cinema = new CinemaLink();

  world: WorldView;
  worldRev = 0;
  /** Server clock estimate, for effects both players must see at the same moment. */
  private clock = { server: Date.now(), mono: typeof performance === "undefined" ? 0 : performance.now() };

  /** Registered by the scene */
  scene: {
    showBubble(mine: boolean, text: string): void;
    playCouple(kind: CoupleKind, initiator: boolean, ax: number, ay: number, at: number): void;
    release(): void;
    toggleSit(): "sat" | "stood" | "busy";
    working(on: boolean): void;
    localEmote(emote: string): void;
    canInteract(): boolean;
    burst(kind: "heart" | "sparkle" | "drop", n: number, at?: { x: number; y: number }): void;
    teleport(x: number, y: number, dir: Dir): void;
    enterRoom(id: RoomId): void;
    leaveRoom(id: RoomId): void;
  } | null = null;

  /** Registered by React */
  onZone: (zoneId: string) => void = () => {};
  onWorld: (w: WorldView) => void = () => {};
  onMidnight: (m: MidnightState) => void = () => {};
  /** Registered by the network client: send now instead of waiting for the next idle tick. */
  wake: () => void = () => {};

  constructor(
    public me: { id: number; role: Role; name: string; appearance: Appearance },
    start: { x: number; y: number; dir: Dir },
    zone: string,
  ) {
    this.local = { ...start, moving: false, pose: "none", zone };
    this.world = viewFor(emptyWorld(), me.role);
  }

  setWorld(w: WorldView, rev?: number) {
    this.world = w;
    if (rev !== undefined) this.worldRev = rev;
    this.onWorld(w);
  }
  syncClock(server: number, rtt: number) {
    const next = { server: server + rtt / 2, mono: performance.now() };
    // Ignore jitter; adopt real corrections.
    if (Math.abs(next.server - this.serverNow()) > 60) this.clock = next;
  }
  serverNow() {
    return this.clock.server + (performance.now() - this.clock.mono);
  }
}
