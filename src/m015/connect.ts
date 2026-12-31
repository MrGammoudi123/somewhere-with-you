import * as character from "@/game/character";
import { outline } from "@/game/pixels";
import type { GameBridge } from "@/game/bridge";
import type { Appearance } from "@/db/schema";

type Actor = { x: number; y: number; pose: string; dir: "up"|"down"|"left"|"right"; time?: number };
type Cast = { lead: Appearance; host?: Appearance; guest?: Appearance };
type Context = CanvasRenderingContext2D;
type Ground = (ctx: Context, seconds: number, shot: { light:number; zoom:number }) => void;
type Art = typeof character & { outline: typeof outline };
type Module = {
  duration: number;
  director: (a: Art) => (c: Context, cast: Cast, elapsed: number, ground: Ground, reduced: boolean) => void;
  ensemble: (a: Art) => (c: Context, a: Appearance, x:number, y:number, pose:string, t:number,
    dir:Actor["dir"], small:boolean, reduced:boolean) => void;
  follower: () => (p: Actor & {zone:string;contact:boolean}, t:number) => Actor;
};

// Call once from the authenticated reveal handler. A failed load leaves
// the native renderer in control. Never initiate progression from rendering.
export async function connect(bridge: Pick<GameBridge,"serverNow">, signal: AbortSignal) {
  const url = new URL("/api/world/m015", window.location.origin).href;
  const mod: Module | null = await import(/* webpackIgnore: true */ url).catch(() => null);
  if (!mod) return null;
  return bind(bridge, signal, mod, { ...character, outline }, window.matchMedia("(prefers-reduced-motion: reduce)"));
}

export function bind(bridge: Pick<GameBridge,"serverNow">, signal: AbortSignal, mod: Module,
  art: Art, motion: Pick<MediaQueryList,"matches">) {
  if (signal.aborted) return null;
  const scene = mod.director(art), paint = mod.ensemble(art), sample = mod.follower();
  return {
    intro(ctx: Context, cast: Cast, startedAt: number, ground: Ground) {
      const elapsed = bridge.serverNow() - startedAt;
      if (signal.aborted || !(elapsed >= 0 && elapsed < mod.duration)) return false;
      scene(ctx, cast, elapsed, ground, motion.matches);
      return true;
    },
    actor(ctx: Context, appearance: Appearance, state: Actor & { zone:string; contact:boolean }) {
      if (signal.aborted) return false;
      const now = bridge.serverNow(), p = sample(state, now);
      paint(ctx, appearance, p.x, p.y, state.pose, state.time ?? now, state.dir, true, motion.matches);
      return true;
    },
  };
}
