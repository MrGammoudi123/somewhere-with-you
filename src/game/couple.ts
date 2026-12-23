/** Pure choreography shared by both clients, so two screens always agree without extra traffic. */
import type { Dir } from "./bridge";
import { blocked, type Point } from "./rooms";

export const HUG_MS = 4200;
export const FLOWER_MS = 3800;
export const BEAT_MS = 600;
export const DANCE_MS = BEAT_MS * 16;
export const LINK_GAP = 11;

/** Where the follower walks relative to the leader: beside when going up/down, trailing when going sideways. */
export function linkTarget(leader: Point, dir: Dir): Point {
  const side = dir === "right" ? -LINK_GAP : LINK_GAP;
  const options: Point[] = [{ x: side, y: 0 }, { x: -side, y: 0 }, { x: 0, y: 7 }, { x: 0, y: -7 }];
  return options.find((o) => !blocked({ x: leader.x + o.x, y: leader.y + o.y })) ?? { x: 0, y: 0 };
}

export type DanceStep = { x: number; y: number; frame: string };
const TWIRL: Dir[] = ["down", "left", "up", "right"];
/** `ms` since the music started; `lead` is the player who asked. Offsets are relative to the shared anchor. */
export function danceAt(ms: number, lead: boolean): DanceStep {
  const beat = Math.max(0, Math.min(15.999, ms / BEAT_MS)), s = lead ? -1 : 1;
  const orbit = (turn: number): DanceStep => {
    const a = (lead ? Math.PI : 0) + turn * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
    const dir: Dir = Math.abs(cx) > 0.6 ? (cx < 0 ? "right" : "left") : cy < 0 ? "down" : "up"; // always facing each other
    return { x: Math.round(cx * 11), y: Math.round(cy * 6), frame: `${dir}-walk${Math.floor(ms / 150) % 4}` };
  };
  if (beat < 4) return { x: s * 10 + Math.round(Math.sin(beat * Math.PI) * 4), y: 0, frame: `dance${Math.floor(beat) % 2}` };
  if (beat < 8) return orbit((beat - 4) / 4);
  if (beat < 12) {
    const twirling = beat < 10 ? !lead : lead;
    return { x: s * 10, y: 0, frame: twirling ? `${TWIRL[Math.floor(ms / 150) % 4]}-idle0` : `hands-${lead ? "a" : "b"}` };
  }
  if (beat < 15) return orbit(-(beat - 12) / 3);
  return { x: s * 6, y: 0, frame: `hug-${lead ? "a" : "b"}${Math.floor(beat * 2) % 2}` };
}

/** Shooting stars come from the server clock: both players look up at the same one. */
export const STAR_EVERY = 13_000, STAR_MS = 1100;
export function shootingStar(now: number) {
  const id = Math.floor(now / STAR_EVERY), t = now - id * STAR_EVERY;
  return { id, k: t < STAR_MS ? t / STAR_MS : -1, recent: t < 5000 };
}
