/** Character sheets: one 20×28 rig, generated from each player's saved appearance. */
import type Phaser from "phaser";
import type { Appearance } from "@/db/schema";
import type { Dir } from "./bridge";
import { canvas, outline, R, rgb, shade, type Ctx } from "./pixels";

export const FRAME_W = 20;
export const FRAME_H = 28;

type Arms = "rest" | "wave0" | "wave1" | "hug" | "hugged" | "handR" | "handL" | "up0" | "up1" | "offer" | "receive" | "work0" | "work1";
type Pose = { dir: Dir; step?: number; breathe?: number; blink?: boolean; happy?: boolean; sit?: boolean; arms?: Arms };

const DIR_LIST: Dir[] = ["down", "left", "right", "up"];
const POSE_LIST: [string, Pose][] = [
  ...DIR_LIST.flatMap((dir): [string, Pose][] => [
    [`${dir}-idle0`, { dir }],
    [`${dir}-idle1`, { dir, breathe: 1 }],
    ...[0, 1, 2, 3].map((step): [string, Pose] => [`${dir}-walk${step}`, { dir, step }]),
    [`${dir}-blink`, { dir, blink: true }],
    [`${dir}-sit0`, { dir, sit: true }],
    [`${dir}-sit1`, { dir, sit: true, breathe: 1 }],
  ]),
  ["wave0", { dir: "down", arms: "wave0", happy: true }], ["wave1", { dir: "down", arms: "wave1", happy: true }],
  ["hug-a0", { dir: "right", arms: "hug", happy: true }], ["hug-a1", { dir: "right", arms: "hug", happy: true, breathe: 1 }],
  ["hug-b0", { dir: "left", arms: "hug", happy: true }], ["hug-b1", { dir: "left", arms: "hug", happy: true, breathe: 1 }],
  ["hands-a", { dir: "down", arms: "handR", happy: true }], ["hands-b", { dir: "down", arms: "handL", happy: true }],
  ["dance0", { dir: "down", arms: "up0", happy: true }], ["dance1", { dir: "down", arms: "up1", happy: true, breathe: 1 }],
  ["flower-a", { dir: "right", arms: "offer", happy: true }], ["flower-b", { dir: "left", arms: "receive", happy: true }],
  ["work0", { dir: "up", arms: "work0" }], ["work1", { dir: "up", arms: "work1", breathe: 1 }],
];
export const FRAME: Record<string, number> = Object.fromEntries(POSE_LIST.map(([k], i) => [k, i]));

function draw(c: Ctx, ox: number, p: Pose, a: Appearance) {
  const flip = p.dir === "right";
  const face = flip ? "left" : p.dir;
  // Side views are drawn once, facing left, and mirrored.
  const P = (col: string, x: number, y: number, w: number, h: number) => R(c, col, ox + (flip ? FRAME_W - x - w : x), y, w, h);
  const skinD = shade(a.skin, -0.16), cloth = a.outfit, clothD = shade(cloth, -0.24), clothL = shade(cloth, 0.22);
  const hair = a.hair, hairD = shade(hair, -0.32), hairL = shade(hair, 0.2);
  const pants = "#3b3660", pantsD = "#2b2748", shoe = "#5a3a30";
  const step = p.step ?? -1;
  const pass = step === 1 || step === 3;
  const up = p.sit ? 3 + (p.breathe ?? 0) : (p.breathe ?? 0) - (pass ? 1 : 0); // whole upper body offset
  const side = face === "left";
  const arms = p.arms ?? "rest";

  // --- legs
  if (p.sit) {
    if (face === "up") { P(pantsD, 6, 23, 8, 3); }
    else if (side) { P(pantsD, 7, 22, 6, 3); P(pants, 4, 22, 6, 2); P(pantsD, 4, 24, 2, 2); P(shoe, 3, 25, 3, 2); }
    else { P(pantsD, 6, 22, 8, 2); P(pants, 6, 23, 3, 2); P(pants, 11, 23, 3, 2); P(shoe, 6, 25, 3, 2); P(shoe, 11, 25, 3, 2); }
  } else if (side) {
    const f = step === 0 ? [4, 10] : step === 2 ? [10, 5] : pass ? [8, 7] : [7, 8];
    P(pantsD, f[1], 20, 3, 5); P(shoe, f[1] - 1, 25 - (pass ? 1 : 0), 4, 2);
    P(pants, f[0], 20, 3, 5); P(shoe, f[0] - 1, 25, 4, 2);
    P(pants, 7, 19, 6, 3);
  } else {
    const l = step === 0 ? 2 : 0, r = step === 2 ? 2 : 0;
    P(pants, 6, 20, 4, 5 - l); P(pantsD, 10, 20, 4, 5 - r);
    P(shoe, 6, 25 - l, 3, 2); P(shoe, 11, 25 - r, 3, 2);
  }

  // --- long hair behind the shoulders
  if (a.hairStyle === "long" && face !== "up") {
    if (side) { P(hairD, 11, 8 + up, 5, 11); P(hair, 11, 8 + up, 4, 9); }
    else { P(hairD, 4, 8 + up, 12, 10); }
  }

  // --- torso
  const bx = side ? 7 : 6, bw = side ? 6 : 8;
  P(cloth, bx, 14 + up, bw, 7);
  P(clothD, bx, 19 + up, bw, 2);
  P(clothD, bx + bw - 1, 14 + up, 1, 6);
  P(clothL, bx + 1, 15 + up, 2, 1);
  if (face === "down") { P(a.skin, 9, 14 + up, 2, 1); P(clothL, 9, 17 + up, 1, 1); }
  P("#e8c46a", bx, 20 + up, bw, 1);

  // --- arms
  const arm = (x: number, y: number, h: number, dark = false) => { P(dark ? clothD : cloth, x, y + up, 2, h - 2); P(a.skin, x, y + up + h - 2, 2, 2); };
  if (arms === "rest") {
    if (side) { const s = step === 0 ? 2 : step === 2 ? -2 : 0; arm(9 + s, 15, 6, true); }
    else { const s = step === 0 ? 1 : 0, t = step === 2 ? 1 : 0; arm(4, 15 - s, 6); arm(14, 15 - t, 6, true); }
    if (p.sit && face === "down") { P(a.skin, 7, 21 + up - 1, 2, 1); P(a.skin, 11, 21 + up - 1, 2, 1); }
  } else if (arms === "wave0" || arms === "wave1") {
    arm(4, 15, 6);
    const x = arms === "wave0" ? 15 : 16;
    P(clothD, 14, 13 + up, 2, 3); P(a.skin, x, 8 + up, 2, 5);
  } else if (arms === "hug") {
    P(clothD, 3, 15 + up, 7, 2); P(cloth, 2, 17 + up, 8, 2); P(a.skin, 1, 15 + up, 2, 2); P(a.skin, 0, 17 + up, 2, 2);
  } else if (arms === "handR") { arm(4, 15, 6); P(clothD, 14, 15 + up, 3, 2); P(a.skin, 17, 16 + up, 2, 2); }
  else if (arms === "handL") { arm(14, 15, 6, true); P(cloth, 3, 15 + up, 3, 2); P(a.skin, 1, 16 + up, 2, 2); }
  else if (arms === "up0" || arms === "up1") {
    const h = arms === "up0" ? 0 : 2;
    P(cloth, 3, 12 + up + h, 3, 3); P(a.skin, 2, 9 + up + h, 2, 3); P(clothD, 14, 14 + up - h, 3, 3); P(a.skin, 16, 11 + up - h, 2, 3);
  } else if (arms === "offer") { P(clothD, 4, 15 + up, 6, 2); P(a.skin, 2, 14 + up, 2, 2); }
  else if (arms === "receive") { P(clothD, 5, 15 + up, 5, 2); P(a.skin, 4, 14 + up, 2, 2); P(cloth, 7, 17 + up, 3, 2); P(a.skin, 6, 16 + up, 1, 2); }
  else { const w = arms === "work0" ? 0 : 1; P(cloth, 4, 13 + up + w, 2, 4); P(a.skin, 5, 12 + up + w, 2, 2); P(clothD, 14, 14 + up - w, 2, 4); P(a.skin, 13, 13 + up - w, 2, 2); }

  // --- head
  P(a.skin, 5, 6 + up, 10, 7); P(a.skin, 6, 5 + up, 8, 9);
  P(skinD, 6, 13 + up, 8, 1);
  if (a.accessory === "scarf") { P("#d9605e", 6, 13 + up, 8, 2); P("#f08a80", 6, 13 + up, 7, 1); P("#b8444a", 12, 15 + up, 2, 4); }

  // --- face
  const ink = "#2a2140";
  if (face === "down") {
    const eye = (x: number) => {
      if (p.blink) P(ink, x, 10 + up, 2, 1);
      else if (p.happy) { P(ink, x, 9 + up, 2, 1); P(ink, x === 7 ? x - 1 : x + 2, 10 + up, 1, 1); }
      else { P(ink, x, 8 + up, 2, 3); P("#ffffff", x === 7 ? x : x + 1, 8 + up, 1, 1); }
    };
    eye(7); eye(11);
    P("#f3a0a4", 5, 11 + up, 2, 1); P("#f3a0a4", 13, 11 + up, 2, 1);
    P(p.happy ? "#b04a5a" : shade(a.skin, -0.28), 9, 12 + up, 2, 1);
    if (a.accessory === "glasses") { for (const x of [6, 10]) { P("#3b3660", x, 7 + up, 4, 1); P("#3b3660", x, 11 + up, 4, 1); P("#3b3660", x, 8 + up, 1, 3); P("#3b3660", x + 3, 8 + up, 1, 3); } P("#3b3660", 5, 8 + up, 1, 1); P("#3b3660", 14, 8 + up, 1, 1); }
  } else if (side) {
    if (p.blink) P(ink, 6, 10 + up, 2, 1);
    else if (p.happy) { P(ink, 6, 9 + up, 2, 1); P(ink, 7, 10 + up, 1, 1); }
    else { P(ink, 6, 8 + up, 2, 3); P("#ffffff", 6, 8 + up, 1, 1); }
    P("#f3a0a4", 7, 11 + up, 2, 1); P(shade(a.skin, -0.42), 5, 12 + up, 1, 1);
    if (a.accessory === "glasses") { P("#3b3660", 5, 8 + up, 4, 1); P("#3b3660", 5, 11 + up, 4, 1); P("#3b3660", 8, 9 + up, 1, 2); P("#3b3660", 9, 9 + up, 3, 1); }
  }

  // --- hair
  const curly = a.hairStyle === "curly";
  if (face === "up") {
    P(hair, 4, 4 + up, 12, 8); P(hair, 6, 3 + up, 8, 10); P(hairL, 7, 4 + up, 4, 1); P(hairD, 5, 11 + up, 10, 1);
    if (a.hairStyle === "long") { P(hair, 5, 11 + up, 10, 8); P(hairD, 6, 18 + up, 8, 1); P(hairD, 9, 12 + up, 1, 6); P(hairL, 7, 12 + up, 1, 5); }
  } else if (side) {
    P(hair, 6, 3 + up, 8, 2); P(hair, 5, 4 + up, 11, 3); P(hair, 10, 6 + up, 6, 6); P(hairD, 14, 8 + up, 2, 4); P(hairD, 5, 6 + up, 5, 1); P(hairL, 8, 4 + up, 4, 1);
    if (a.hairStyle === "long") { P(hair, 11, 11 + up, 4, 6); P(hairL, 12, 9 + up, 1, 6); }
  } else {
    P(hair, 6, 3 + up, 8, 2); P(hair, 4, 4 + up, 12, 3); P(hair, 4, 7 + up, 2, 4); P(hair, 14, 7 + up, 2, 4);
    P(hairL, 7, 4 + up, 4, 1); P(hairD, 6, 6 + up, 8, 1); P(hair, 6, 7 + up, 1, 1); P(hair, 13, 7 + up, 1, 1); P(hair, 9, 6 + up, 3, 1);
    if (a.hairStyle === "long") { P(hair, 4, 10 + up, 2, 8); P(hair, 14, 10 + up, 2, 8); P(hairL, 4, 11 + up, 1, 5); P(hairD, 15, 11 + up, 1, 7); }
  }
  if (a.hairStyle === "bun") { const x = side ? 11 : 8; P(hair, x, 0 + up, 5, 4); P(hairL, x + 1, 1 + up, 2, 1); P(hairD, x, 3 + up, 5, 1); }
  if (curly) for (const [x, y] of [[4, 3], [7, 2], [10, 2], [13, 3], [3, 6], [15, 6], [3, 9], [15, 9]] as const) { if (side && x < 6 && y > 4) continue; P(hair, x, y + up, 3, 3); P(hairL, x, y + up, 1, 1); }
  if (a.accessory === "jasmine") { const x = side ? 12 : 13; P("#ffffff", x, 5 + up, 3, 1); P("#ffffff", x + 1, 4 + up, 1, 3); P("#f5c95c", x + 1, 5 + up, 1, 1); P("#5fae6e", x - 1, 6 + up, 1, 1); }
}

export function makeCharacterSheet(scene: Phaser.Scene, key: string, a: Appearance) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const [cv, c] = canvas(FRAME_W * POSE_LIST.length, FRAME_H);
  const ink = rgb("#2a1f3d");
  POSE_LIST.forEach(([, p], i) => {
    draw(c, i * FRAME_W, p, a);
    outline(c, i * FRAME_W, FRAME_W, FRAME_H, ink, 225);
  });
  const tex = scene.textures.addCanvas(key, cv)!;
  for (let i = 0; i < POSE_LIST.length; i++) tex.add(i, 0, i * FRAME_W, 0, FRAME_W, FRAME_H);
}

/** Live preview used by the character creator. */
export function renderCharacterPreview(target: HTMLCanvasElement, a: Appearance, dir: Dir = "down", t = 0) {
  target.width = FRAME_W;
  target.height = FRAME_H;
  const ctx = target.getContext("2d")!;
  draw(ctx, 0, { dir, step: Math.floor(t) % 4, blink: Math.floor(t) % 13 === 12 }, a);
  outline(ctx, 0, FRAME_W, FRAME_H, rgb("#2a1f3d"), 225);
}
