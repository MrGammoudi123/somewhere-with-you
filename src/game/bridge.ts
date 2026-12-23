import type { Appearance } from "@/db/schema";
import type { CoopSnapshot } from "@/lib/coop-server";

export type Dir = "up" | "down" | "left" | "right";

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

export type CoupleKind = "hug" | "hands";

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
  galleryCardOpen = false;

  /** Latest co-op snapshot from the server (garden stage, coffee, question). */
  coop: CoopSnapshot | null = null;

  /** Registered by the scene */
  scene: {
    showBubble(mine: boolean, text: string): void;
    showEmote(mine: boolean, emote: string): void;
    playCouple(kind: CoupleKind, initiator: boolean, ax: number, ay: number): void;
    toggleSit(): boolean;
    localEmote(emote: string): void;
    canInteract(): boolean;
    nearPartner(): boolean;
    teleport(x: number, y: number, dir: Dir): void;
    coopFx(kind: "garden" | "coffee", stage: number): void;
  } | null = null;

  /** Registered by React */
  onZone: (zoneId: string) => void = () => {};

  constructor(
    public me: { id: number; role: "host" | "guest"; name: string; appearance: Appearance },
    start: { x: number; y: number; dir: Dir },
    zone: string,
  ) {
    this.local = { ...start, moving: false, pose: "none", zone };
  }
}
