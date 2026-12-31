/** Reference-only current integrated M015 preview painter. Never import directly into the live client. */
import type Phaser from "phaser";
import type { Appearance } from "@/db/schema";
import type { Dir } from "@/game/bridge";
import { addTexture, canvas, outline, R, rgb, shade, type Ctx } from "@/game/pixels";
export type Growth = {months:number; years:number; rest:number; stage:number; legs:number; torso:number; hair:number; speed:number; season:"winter"|"spring"|"summer"|"autumn"};
export type KidPose = "stand" | "breathe" | "walk0" | "walk1" | "walk2" | "walk3" | "blink" | "sit" | "sleep" | "happy" | "jump" | "reach" | "clap0" | "clap1" | "hug" | "carried";
export const KW = 22, KH = 30;
const INK = rgb("#2a1f3d"), EYE = "#2a2140";
const DRESS = { winter: "#9a72cf", spring: "#e58fc0", summer: "#f2bd4e", autumn: "#d9774a" };

export const mix = (a: string, b: string, k = 0.5) => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("");
};
export type Looks = Record<"host" | "guest", Appearance>;
/** Preserve the inherited player palette and season. */
export const kidColors = (looks: Looks, g: Growth) => ({
  skin: mix(looks.host.skin, looks.guest.skin), hair: mix(looks.host.hair, looks.guest.hair),
  ribbon: looks.guest.outfit, shoe: looks.host.outfit, dress: DRESS[g.season],
});

export function paintKid(c: Ctx, looks: Looks, g: Growth, pose: KidPose, view: "down" | "up" | "side", cream: boolean) {
  const k = kidColors(looks, g), skinD = shade(k.skin, -0.15), hairD = shade(k.hair, -0.3), hairL = shade(k.hair, 0.24), dressD = shade(k.dress, -0.22);
  if (pose === "sleep") {
    R(c, k.hair, 1, 17, 10, 10); R(c, k.skin, 3, 19, 8, 7); R(c, hairD, 1, 17, 10, 2); R(c, EYE, 5, 22, 2, 1); R(c, EYE, 9, 22, 2, 1); R(c, "#f3a0a4", 4, 24, 2, 1); R(c, k.ribbon, 1, 19, 2, 2);
    R(c, "#f7b6d2", 10, 20, 11, 8); R(c, "#ffd4e6", 10, 20, 11, 2); R(c, "#d98ab0", 10, 26, 11, 2);
    return;
  }
  const upgraded = typeof window === "undefined" || !new URLSearchParams(window.location.search).has("original");
  const sit = pose === "sit", step = pose.startsWith("walk") ? Number(pose[4]) : -1;
  const waddle = step === 0 ? -1 : step === 2 ? 1 : 0, bob = step === 1 || step === 3 ? -1 : pose === "breathe" ? 1 : 0;
  const lift = pose === "jump" ? 4 : 0, legs = sit ? 1 : g.legs, floor = KH - 1 - lift;
  const bodyTop = floor - legs - g.torso + bob, headTop = bodyTop - 10, x0 = waddle;
  const P = (col: string, x: number, y: number, w: number, h: number) => R(c, col, x + x0, y, w, h);
  // legs and tiny shoes
  if (sit) { P(k.skin, 5, floor - 2, 4, 2); P(k.skin, 13, floor - 2, 4, 2); P(k.shoe, 3, floor - 3, 3, 3); P(k.shoe, 16, floor - 3, 3, 3); }
  else if (pose !== "carried") {
    const l = step === 0 ? 1 : 0, r = step === 2 ? 1 : 0;
    R(c, k.skin, 8, floor - legs, 2, legs - l); R(c, skinD, 12, floor - legs, 2, legs - r);
    R(c, k.shoe, 7, floor - 1 - l, 3, 2); R(c, k.shoe, 12, floor - 1 - r, 3, 2);
  } else { P(k.skin, 8, floor - 4, 2, 3); P(k.skin, 12, floor - 4, 2, 3); P(k.shoe, 7, floor - 2, 3, 2); P(k.shoe, 12, floor - 2, 3, 2); }
  // little dress
  P(k.dress, 7, bodyTop, 8, g.torso); P(k.dress, 6, bodyTop + g.torso - 3, 10, 3); P(dressD, 6, bodyTop + g.torso - 1, 10, 1); P("#fff3e4", 9, bodyTop, 4, 1);
  if (g.stage < 2) P("#fff3e4", 10, bodyTop + 3, 2, 2); else { P("#fff3e4", 8, bodyTop + 3, 1, 1); P("#fff3e4", 13, bodyTop + 3, 1, 1); }
  if (upgraded) {
    // M015-inspired embroidery, natural fabric highlights, preserving inherited colours and scale.
    P(shade(k.dress, 0.26), 7, bodyTop + 1, 1, Math.max(1,g.torso-3));
    P(shade(k.dress, -0.12), 13, bodyTop + 2, 1, Math.max(1,g.torso-3));
    P("#ffe4bc", 7, bodyTop + g.torso - 2, 8, 1);
    if(view!=="up") P("#ffc663", 10, bodyTop + 1, 1, 1);
    P(shade(k.shoe, 0.22), 8, floor - 1, 1, 1);
  }
  // arms
  const arm = (x: number, y: number, w: number, h: number, hx: number, hy: number) => { P(k.dress, x, y, w, h); P(k.skin, hx, hy, 2, 2); };
  if (pose === "jump" || (pose === "happy" && g.stage > 1)) { arm(5, bodyTop - 2, 2, 4, 4, bodyTop - 4); arm(15, bodyTop - 2, 2, 4, 16, bodyTop - 4); }
  else if (pose === "hug") { arm(3, bodyTop + 1, 4, 2, 2, bodyTop + 1); arm(15, bodyTop + 1, 4, 2, 18, bodyTop + 1); }
  else if (pose === "reach") { arm(5, bodyTop + 1, 2, 3, 5, bodyTop + 4); arm(15, bodyTop + 1, 4, 2, 18, bodyTop + 1); }
  else if (pose === "clap0") { arm(5, bodyTop + 1, 3, 2, 7, bodyTop + 1); arm(14, bodyTop + 1, 3, 2, 13, bodyTop + 1); }
  else if (pose === "clap1") { arm(6, bodyTop + 1, 4, 2, 9, bodyTop + 1); arm(12, bodyTop + 1, 4, 2, 11, bodyTop + 1); }
  else { const s = step === 0 ? 1 : step === 2 ? -1 : 0; arm(5, bodyTop + 1, 2, 3 - s, 5, bodyTop + 4 - s); arm(15, bodyTop + 1, 2, 3 + s, 15, bodyTop + 4 + s); }
  // a big round head
  const hy = headTop, tail = 3 + g.hair;
  P(k.skin, 5, hy + 1, 12, 10); P(k.skin, 6, hy, 10, 12); P(skinD, 7, hy + 11, 8, 1);
  if (view === "up") { P(k.hair, 5, hy, 12, 10); P(k.hair, 6, hy - 1, 10, 12 + Math.min(3, g.hair)); P(hairL, 8, hy + 1, 5, 1); P(hairD, 11, hy + 3, 1, 7); }
  else if (view === "side") { P(k.hair, 6, hy - 1, 10, 3); P(k.hair, 5, hy + 1, 12, 3); P(k.hair, 12, hy + 3, 5, 6 + Math.min(3, g.hair)); P(hairL, 8, hy, 4, 1); P(hairD, 6, hy + 3, 4, 1); }
  else { P(k.hair, 6, hy - 1, 10, 3); P(k.hair, 5, hy + 1, 12, 3); P(k.hair, 4, hy + 3, 2, 4 + Math.min(4, g.hair)); P(k.hair, 16, hy + 3, 2, 4 + Math.min(4, g.hair)); P(k.hair, 7, hy + 4, 3, 1); P(k.hair, 12, hy + 4, 2, 1); P(hairL, 8, hy, 4, 1); P(hairD, 6, hy + 3, 10, 1); }
  // two tufts with the guest colour, and one curl that never stays down
  P(k.hair, 10, hy - 3, 2, 2); P(k.hair, 12, hy - 3, 1, 1);
  const puff = (x: number) => { P(k.hair, x, hy + 1, 3, Math.min(8, tail)); P(hairL, x, hy + 2, 1, 2); P(k.ribbon, x, hy + 1, 3, 1); };
  if (view === "side") puff(17); else { puff(2); puff(17); }
  if (upgraded) {
    const sway = step===0?-1:step===2?1:0;
    if(view!=="side") { P(hairD, 2+sway, hy+3, 1, Math.max(1,Math.min(5,tail-1))); P(hairL, 3+sway,hy+2,1,2); }
    P(hairD, 18+sway, hy+3,1,Math.max(1,Math.min(5,tail-1)));
    P(shade(k.ribbon,0.35), 17,hy+1,1,1);
    if(view!=="side") P(shade(k.ribbon,0.35),2,hy+1,1,1);
  }
  // face
  const happy = pose === "happy" || pose === "jump" || pose.startsWith("clap") || pose === "hug";
  if (view !== "up") {
    const eyes = view === "side" ? [6] : [7, 13];
    for (const x of eyes) {
      if (pose === "blink") P(EYE, x, hy + 7, 2, 1);
      else if (happy) { P(EYE, x, hy + 6, 2, 1); P(EYE, x - 1, hy + 7, 1, 1); P(EYE, x + 2, hy + 7, 1, 1); }
      else { P(EYE, x, hy + 5, 2, 3); P("#ffffff", x + 1, hy + 5, 1, 1); }
    }
    P("#f08a9a", view === "side" ? 6 : 5, hy + 8, 2, 1); if (view === "down") P("#f08a9a", 15, hy + 8, 2, 1);
    const mx = view === "side" ? 5 : 10;
    if (happy) { P("#6e2036", mx, hy + 9, 2, 2); P("#f08a90", mx, hy + 10, 2, 1); } else if (pose === "reach") P("#6e2036", mx, hy + 9, 2, 1); else P("#b04a5a", mx, hy + 9, 2, 1);
    if (cream) { const w = "#fffaf2"; P(w, 10, hy + 7, 2, 2); P(w, 5, hy + 8, 3, 2); P(w, 4, hy + 9, 1, 2); P(w, 12, hy + 10, 3, 2); P(w, 14, hy + 3, 2, 2); P("#ffb6cc", 6, hy + 8, 1, 1); P("#ffb6cc", 13, hy + 10, 1, 1); }
  }
}

/** Frames are painted the first time somebody needs them, then reused. */
export function kidTexture(scene: Phaser.Scene, looks: Looks, g: Growth, pose: KidPose, dir: Dir, cream = false) {
  const view = dir === "down" ? "down" : dir === "up" ? "up" : "side";
  const key = `k9-${g.legs}${g.torso}${g.hair}${g.stage}${g.season}-${pose}-${view}${cream ? "-c" : ""}`;
  if (!scene.textures.exists(key)) {
    const [cv, c] = canvas(KW, KH); paintKid(c, looks, g, pose, view, cream); outline(c, 0, KW, KH, INK, 225); addTexture(scene, key, cv);
    scene.textures.get(key).setFilter(1); // nearest
  }
  return { key, flip: dir === "right" };
}

