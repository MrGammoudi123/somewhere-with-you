/**
 * Built separately (scripts/build-m020-kid.mjs) and served behind authentication, so the approved
 * character never becomes part of the public static output.
 */
import type Phaser from "phaser";
import type { Dir } from "@/game/bridge";
import type { Frame, Growth, Looks } from "@/m016/painter";
import { sample, type Action } from "@/m016/motion";
import { kidTexture } from "@/m017/art";
import { Life, type Person } from "@/m017/life";
import type { KidArt } from "../kid-api";

const season = (ms: number): Growth["season"] => {
  const m = new Date(ms + 3_600_000).getUTCMonth();
  return m < 2 || m === 11 ? "winter" : m < 5 ? "spring" : m < 8 ? "summer" : "autumn";
};
const growth = (ms: number): Growth => ({ months: 7, years: 0, rest: 7, stage: 0, legs: 3, torso: 6, hair: 0, speed: 32, season: season(ms) });

const art: KidArt = {
  texture(scene: Phaser.Scene, looks: unknown, frame: string, dir: Dir, now: number) {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const walking = frame.startsWith("walk") || frame.startsWith("run");
    const accent = frame === "sleep" || frame === "carried" ? "sleepy" : frame === "hug" || frame === "snuggle" || frame === "shy" ? "tender"
      : frame === "happy" || frame === "laugh" || frame.startsWith("clap") ? "delight" : walking ? "listen" : "rest";
    return kidTexture(scene, looks as Looks, growth(now), frame as Frame, dir, false,
      { accent, beat: calm ? 0 : Math.floor(now / (walking ? 110 : 340)) % 4, blink: !walking && frame !== "sleep" && now % 4670 < 105, gaze: 0 });
  },
  frame: (action: string, ms: number) => sample(action as Action, ms),
  /** The approved autonomous behaviour, continuing from wherever she was left. */
  life(at) {
    const life = new Life(at, 32);
    let following: string | null = null;
    return (adult: Person, who: string, dt: number) => {
      if (following !== who) { following = who; life.select("Follow", adult); }
      const look = life.tick(dt, adult, undefined, false);
      return { x: life.p.x, y: life.p.y, dir: life.dir, frame: look.frame };
    };
  },
};
(window as Window & { __swyKid?: KidArt }).__swyKid = art;
