import type Phaser from "phaser";
import type { Dir } from "@/game/bridge";

export type Walker = { x: number; y: number; moving: boolean; dir: Dir; pose: string };
export type KidArt = {
  texture(scene: Phaser.Scene, looks: unknown, frame: string, dir: Dir, now: number): { key: string; flip: boolean };
  frame(action: string, ms: number): string;
  life(at: { x: number; y: number }): (adult: Walker, who: string, dt: number) => { x: number; y: number; dir: Dir; frame: string };
};

let loading: Promise<KidArt | null> | null = null;
/** A refusal (not released yet, signed out) is simply "no child"; it is asked again later. */
export function loadKid(): Promise<KidArt | null> {
  const w = window as Window & { __swyKid?: KidArt };
  if (w.__swyKid) return Promise.resolve(w.__swyKid);
  return (loading ??= new Promise((done) => {
    const s = document.createElement("script");
    const fail = () => { s.remove(); setTimeout(() => { loading = null; }, 5000); done(null); };
    s.src = "/api/world/family/kid";
    s.onload = () => (w.__swyKid ? done(w.__swyKid) : fail());
    s.onerror = fail;
    document.head.appendChild(s);
  }));
}
