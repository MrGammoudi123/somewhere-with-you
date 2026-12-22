/**
 * Original procedural pixel art for the Island of Lanterns.
 * Everything is drawn at native 16px/tile and scaled by the camera with nearest-neighbour filtering,
 * so these generators are the first-pass "asset pipeline". Hand-painted sheets from /assets can later
 * replace any texture key without touching gameplay code.
 */
import type Phaser from "phaser";
import { hash2, MAP_H, MAP_W, TILE, type TileKind, type WorldMap } from "./map";
import type { Appearance } from "@/db/schema";

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}
const R = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v))));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const PAL = {
  grass: "#5aa874",
  grassDark: "#4a9567",
  grassLight: "#74c088",
  path: "#e9dcc0",
  pathDark: "#d2c19b",
  sand: "#f1e1b0",
  sandDark: "#dfcb92",
  hill: "#86c98f",
  hillDark: "#6fb27c",
  wood: "#b0794a",
  woodDark: "#8d5d37",
  water: "#3b6fb5",
  waterLight: "#79b4ea",
  waterDeep: "#2f5a9c",
};

function drawTile(c: Ctx, kind: TileKind, tx: number, ty: number) {
  const x = tx * TILE, y = ty * TILE;
  const r = (i: number) => hash2(tx, ty, 100 + i);
  switch (kind) {
    case "grass":
    case "flowers": {
      R(c, PAL.grass, x, y, 16, 16);
      for (let i = 0; i < 5; i++) R(c, r(i) > 0.5 ? PAL.grassDark : PAL.grassLight, x + Math.floor(r(i + 9) * 15), y + Math.floor(r(i + 20) * 14), 1, 2);
      if (kind === "flowers") {
        const cols = ["#ffb6d3", "#fff4c2", "#ffffff", "#c9b6ff"];
        for (let i = 0; i < 3; i++) {
          const fx = x + 2 + Math.floor(r(i + 40) * 11), fy = y + 2 + Math.floor(r(i + 50) * 11);
          const col = cols[Math.floor(r(i + 60) * cols.length)];
          R(c, col, fx, fy, 2, 2);
          R(c, "#f2c14e", fx, fy, 1, 1);
          R(c, PAL.grassDark, fx, fy + 2, 1, 2);
        }
      }
      break;
    }
    case "path": {
      R(c, PAL.path, x, y, 16, 16);
      for (let i = 0; i < 4; i++) R(c, PAL.pathDark, x + Math.floor(r(i) * 12), y + Math.floor(r(i + 5) * 12), 3, 2);
      R(c, PAL.pathDark, x, y + 15, 16, 1);
      R(c, PAL.pathDark, x + 15, y, 1, 16);
      break;
    }
    case "hill": {
      R(c, PAL.hill, x, y, 16, 16);
      for (let i = 0; i < 6; i++) R(c, r(i) > 0.5 ? PAL.hillDark : "#a2dba6", x + Math.floor(r(i + 9) * 15), y + Math.floor(r(i + 20) * 14), 1, 2);
      if (ty % 3 === 0) R(c, PAL.hillDark, x, y + 15, 16, 1);
      break;
    }
    case "sand": {
      R(c, PAL.sand, x, y, 16, 16);
      for (let i = 0; i < 4; i++) R(c, PAL.sandDark, x + Math.floor(r(i) * 14), y + Math.floor(r(i + 5) * 14), 2, 1);
      break;
    }
    case "wood":
    case "bridge": {
      R(c, PAL.wood, x, y, 16, 16);
      for (let k = 0; k < 4; k++) R(c, PAL.woodDark, x, y + k * 4 + 3, 16, 1);
      for (let k = 0; k < 4; k++) R(c, "#c48d5b", x + 2 + Math.floor(r(k) * 10), y + k * 4 + 1, 3, 1);
      if (kind === "bridge") {
        R(c, PAL.woodDark, x, y, 1, 16);
        R(c, PAL.woodDark, x + 15, y, 1, 16);
      }
      break;
    }
    case "water":
      R(c, PAL.water, x, y, 16, 16);
      break;
  }
}

export function makeGround(scene: Phaser.Scene, map: WorldMap) {
  const [cv, c] = canvas(MAP_W * TILE, MAP_H * TILE);
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) drawTile(c, map.ground[ty][tx], tx, ty);
  // path soft edges against grass
  scene.textures.addCanvas("ground", cv);

  // animated water frames (4)
  for (let f = 0; f < 4; f++) {
    const [wc, w] = canvas(16, 16);
    R(w, PAL.water, 0, 0, 16, 16);
    R(w, PAL.waterDeep, 0, 8, 16, 1);
    for (let i = 0; i < 4; i++) {
      const wx = (i * 5 + f * 3) % 16;
      const wy = 2 + i * 4;
      R(w, PAL.waterLight, wx, wy, 4, 1);
      R(w, "#a9d4f5", (wx + 2) % 16, wy, 1, 1);
    }
    scene.textures.addCanvas(`water${f}`, wc);
  }
}

function glowTexture(scene: Phaser.Scene, key: string, size: number, color: string) {
  const [cv, c] = canvas(size, size);
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  scene.textures.addCanvas(key, cv);
}

export function makeProps(scene: Phaser.Scene) {
  const add = (key: string, w: number, h: number, draw: (c: Ctx) => void) => {
    const [cv, c] = canvas(w, h);
    draw(c);
    scene.textures.addCanvas(key, cv);
  };

  add("tree", 16, 32, (c) => {
    R(c, "#6b4630", 7, 22, 3, 9);
    R(c, "#4e3322", 7, 22, 1, 9);
    R(c, "#2f7a4f", 2, 6, 12, 15);
    R(c, "#2f7a4f", 4, 3, 8, 3);
    R(c, "#3f9660", 3, 6, 6, 8);
    R(c, "#58b878", 4, 7, 3, 3);
    R(c, "#235f3e", 3, 17, 10, 4);
    R(c, "#235f3e", 11, 8, 3, 10);
  });
  add("pine", 16, 32, (c) => {
    R(c, "#5d3d29", 7, 26, 3, 5);
    for (let i = 0; i < 4; i++) {
      const w = 4 + i * 3, y = 4 + i * 6;
      R(c, "#256b57", 8 - w / 2, y, w, 7);
      R(c, "#348a6f", 8 - w / 2, y, Math.ceil(w / 2), 5);
      R(c, "#1b5042", 8 - w / 2 + 1, y + 6, w - 2, 1);
    }
  });
  add("sakura", 32, 32, (c) => {
    R(c, "#6b4630", 14, 20, 4, 11);
    R(c, "#8a5d42", 15, 20, 1, 11);
    R(c, "#6b4630", 10, 18, 4, 2);
    R(c, "#6b4630", 18, 16, 4, 2);
    const blobs: [number, number, number, number][] = [[3, 6, 14, 12], [13, 2, 16, 14], [8, 8, 18, 12], [1, 12, 10, 7], [21, 11, 10, 8]];
    for (const [x, y, w, h] of blobs) R(c, "#f4a6c6", x, y, w, h);
    for (const [x, y, w, h] of blobs) R(c, "#ffc9de", x + 1, y + 1, Math.floor(w / 2), Math.floor(h / 3));
    R(c, "#d97ba4", 6, 16, 20, 3);
    for (let i = 0; i < 14; i++) R(c, "#fff0f6", 3 + Math.floor(hash2(i, 1) * 26), 4 + Math.floor(hash2(i, 2) * 16), 1, 1);
  });
  add("lamp", 16, 32, (c) => {
    R(c, "#3a3350", 7, 12, 2, 19);
    R(c, "#3a3350", 5, 30, 6, 2);
    R(c, "#2a2540", 5, 6, 6, 2);
    R(c, "#ffd27a", 6, 8, 4, 5);
    R(c, "#fff1b8", 7, 9, 2, 3);
    R(c, "#2a2540", 6, 4, 4, 2);
    R(c, "#2a2540", 7, 2, 2, 2);
  });
  add("bench", 32, 16, (c) => {
    R(c, "#6c4a34", 2, 8, 2, 6);
    R(c, "#6c4a34", 28, 8, 2, 6);
    R(c, "#b0794a", 1, 6, 30, 4);
    R(c, "#c9915c", 1, 6, 30, 1);
    R(c, "#8d5d37", 2, 2, 28, 3);
    R(c, "#a56e42", 2, 2, 28, 1);
  });
  add("fountain", 64, 48, (c) => {
    R(c, "#a9a3b8", 2, 16, 60, 28);
    R(c, "#cfc9dc", 2, 16, 60, 4);
    R(c, "#8a849b", 2, 40, 60, 4);
    R(c, "#3b78c0", 6, 22, 52, 16);
    R(c, "#7fbdf2", 10, 25, 14, 1);
    R(c, "#7fbdf2", 38, 31, 16, 1);
    R(c, "#cfc9dc", 28, 6, 8, 24);
    R(c, "#a9a3b8", 28, 6, 2, 24);
    R(c, "#cfc9dc", 24, 8, 16, 3);
    R(c, "#bfe6ff", 31, 0, 2, 8);
    R(c, "#bfe6ff", 27, 3, 1, 5);
    R(c, "#bfe6ff", 36, 3, 1, 5);
  });
  add("hedge", 16, 16, (c) => {
    R(c, "#2d7a4c", 0, 2, 16, 14);
    R(c, "#3f9660", 0, 2, 16, 4);
    for (let i = 0; i < 6; i++) R(c, "#58b878", Math.floor(hash2(i, 5) * 14), 3 + Math.floor(hash2(i, 6) * 10), 2, 1);
    R(c, "#ffb6d3", 3, 8, 1, 1);
    R(c, "#fff4c2", 11, 5, 1, 1);
  });
  add("bush", 16, 16, (c) => {
    R(c, "#2d7a4c", 2, 5, 12, 10);
    R(c, "#3f9660", 3, 4, 8, 4);
    R(c, "#ff8fb8", 5, 8, 2, 2);
    R(c, "#ffd27a", 10, 10, 2, 2);
  });
  add("rock", 16, 16, (c) => {
    R(c, "#8d8aa0", 3, 7, 10, 7);
    R(c, "#b4b1c6", 4, 6, 7, 3);
    R(c, "#6c6a80", 3, 12, 10, 2);
  });
  add("petal", 3, 3, (c) => {
    R(c, "#ffc9de", 0, 0, 2, 2);
    R(c, "#ff9cc0", 1, 1, 2, 2);
  });
  add("heart", 7, 6, (c) => {
    R(c, "#ff5c8a", 1, 0, 2, 1);
    R(c, "#ff5c8a", 4, 0, 2, 1);
    R(c, "#ff5c8a", 0, 1, 7, 2);
    R(c, "#ff5c8a", 1, 3, 5, 1);
    R(c, "#ff5c8a", 2, 4, 3, 1);
    R(c, "#ff5c8a", 3, 5, 1, 1);
    R(c, "#ffb3c7", 1, 1, 1, 1);
  });
  add("sparkle", 5, 5, (c) => {
    R(c, "#fff7c2", 2, 0, 1, 5);
    R(c, "#fff7c2", 0, 2, 5, 1);
    R(c, "#ffffff", 2, 2, 1, 1);
  });
  glowTexture(scene, "glow", 96, "rgba(255,196,110,0.85)");
  glowTexture(scene, "firefly", 12, "rgba(220,255,140,1)");
}

const BUILDING_STYLES: Record<string, { roof: string; wall: string; trim: string; accent: string }> = {
  cafe: { roof: "#6e4aa0", wall: "#e9d3b8", trim: "#4a3270", accent: "#ffd27a" },
  cinema: { roof: "#a8324f", wall: "#d8c7d2", trim: "#6e1f35", accent: "#ffe27a" },
  home: { roof: "#3f86b8", wall: "#f0e0c8", trim: "#2a5f86", accent: "#ffd27a" },
};

export function makeBuilding(scene: Phaser.Scene, key: string, variant: string, wt: number, ht: number) {
  const st = BUILDING_STYLES[variant] ?? BUILDING_STYLES.home;
  const W = wt * TILE, H = ht * TILE;
  const [cv, c] = canvas(W, H);
  const roofH = Math.floor(H * 0.46);
  R(c, st.wall, 2, roofH - 2, W - 4, H - roofH + 2);
  R(c, shade(st.wall, -0.15), 2, H - 4, W - 4, 4);
  // roof with tile rows
  R(c, st.roof, 0, 2, W, roofH);
  for (let y = 2; y < roofH + 2; y += 4) R(c, shade(st.roof, -0.2), 0, y + 3, W, 1);
  for (let y = 4; y < roofH; y += 8) for (let x = 0; x < W; x += 6) R(c, shade(st.roof, 0.18), x + ((y / 4) % 2 ? 3 : 0), y, 3, 1);
  R(c, st.trim, 0, roofH + 1, W, 2);
  // windows
  const winY = roofH + 6;
  const nWin = Math.max(2, Math.floor((W - 24) / 30) + 1);
  for (let i = 0; i < nWin; i++) {
    const wx = i % 2 === 0 ? 6 + Math.floor((i / 2) * 26) : W - 18 - Math.floor((i - 1) / 2) * 26;
    if (Math.abs(wx + 6 - W / 2) < 14) continue;
    R(c, st.trim, wx - 1, winY - 1, 14, 12);
    R(c, st.accent, wx, winY, 12, 10);
    R(c, "#fff3c4", wx + 1, winY + 1, 4, 3);
    R(c, st.trim, wx + 6, winY, 1, 10);
  }
  // door
  const dx = Math.floor(W / 2) - 5;
  R(c, st.trim, dx - 1, H - 20, 12, 20);
  R(c, "#7a4e30", dx, H - 18, 10, 18);
  R(c, "#a56e42", dx, H - 18, 4, 18);
  R(c, "#ffd27a", dx + 8, H - 9, 1, 2);
  // sign board
  R(c, st.trim, Math.floor(W / 2) - 14, roofH - 6, 28, 9);
  R(c, st.accent, Math.floor(W / 2) - 12, roofH - 4, 24, 5);
  if (variant === "cinema") for (let i = 0; i < 9; i++) R(c, i % 2 ? "#fff" : st.accent, 4 + i * Math.floor((W - 8) / 9), roofH + 4, 2, 2);
  if (variant === "home") {
    R(c, "#7d4a37", W - 18, 0, 7, 10); // chimney
    R(c, "#5a3426", W - 18, 0, 7, 2);
  }
  if (variant === "cafe") {
    R(c, "#fff", 8, H - 8, 4, 4);
    R(c, "#c9915c", 9, H - 4, 2, 4); // little table
    R(c, "#fff", W - 14, H - 8, 4, 4);
    R(c, "#c9915c", W - 13, H - 4, 2, 4);
  }
  scene.textures.addCanvas(key, cv);
}

/* ------------------------------- characters ------------------------------- */

export const FRAME_W = 16;
export const FRAME_H = 24;
export const FRAMES = { down: 0, left: 4, right: 8, up: 12, wave: 16, sit: 17, hugA: 18, hugB: 19, handsA: 20, handsB: 21, count: 22 } as const;

function drawChar(c: Ctx, ox: number, dir: "down" | "left" | "right" | "up", step: number, special: string | null, a: Appearance) {
  const P = (col: string, x: number, y: number, w: number, h: number) => R(c, col, ox + x, y, w, h);
  const pants = "#3a3550";
  const dark = shade(a.outfit, -0.25);
  const hairD = shade(a.hair, -0.25);
  const sit = special === "sit";
  const yo = sit ? 3 : 0; // upper-body offset when sitting
  let face = dir;
  if (special === "hugA") face = "right";
  if (special === "hugB") face = "left";
  if (special === "handsA" || special === "handsB" || special === "wave" || sit) face = "down";

  // legs & shoes
  if (sit) {
    P(pants, 4, 20, 8, 2);
    P("#2d2433", 4, 22, 3, 1);
    P("#2d2433", 9, 22, 3, 1);
  } else {
    const lUp = step === 1 ? 1 : 0, rUp = step === 3 ? 1 : 0;
    P(pants, 5, 17, 3, 5 - lUp);
    P(pants, 8, 17, 3, 5 - rUp);
    P("#2d2433", 5, 22 - lUp, 3, 2);
    P("#2d2433", 8, 22 - rUp, 3, 2);
  }
  // torso
  const narrow = face === "left" || face === "right";
  const bx = narrow ? 5 : 4, bw = narrow ? 6 : 8;
  P(a.outfit, bx, 11 + yo, bw, 7);
  P(dark, bx, 16 + yo, bw, 1);
  P(shade(a.outfit, 0.25), bx + 1, 12 + yo, 2, 1);
  // arms
  const armCol = a.outfit;
  if (special === "wave") {
    P(armCol, 3, 11, 1, 5);
    P(armCol, 12, 9, 1, 3);
    P(a.skin, 12, 6, 1, 3);
    P(a.skin, 13, 5, 2, 2);
  } else if (special === "hugA") {
    P(armCol, 9, 12, 5, 2);
    P(a.skin, 14, 12, 1, 2);
    P(armCol, 6, 13, 3, 2);
  } else if (special === "hugB") {
    P(armCol, 2, 12, 5, 2);
    P(a.skin, 1, 12, 1, 2);
    P(armCol, 7, 13, 3, 2);
  } else if (special === "handsA") {
    P(armCol, 3, 11, 1, 5);
    P(armCol, 12, 12, 3, 1);
    P(a.skin, 15, 12, 1, 1);
  } else if (special === "handsB") {
    P(armCol, 12, 11, 1, 5);
    P(armCol, 1, 12, 3, 1);
    P(a.skin, 0, 12, 1, 1);
  } else if (narrow) {
    const swing = step === 1 ? -1 : step === 3 ? 1 : 0;
    P(armCol, 7 + swing, 12 + yo, 2, 5);
    P(a.skin, 7 + swing, 17 + yo, 2, 1);
  } else {
    const sw = step === 1 ? 1 : 0, sw2 = step === 3 ? 1 : 0;
    P(armCol, 3, 11 + yo + sw, 1, 5);
    P(armCol, 12, 11 + yo + sw2, 1, 5);
    P(a.skin, 3, 16 + yo + sw, 1, 1);
    P(a.skin, 12, 16 + yo + sw2, 1, 1);
  }
  // head
  P(a.skin, 4, 3 + yo, 8, 8);
  P(shade(a.skin, -0.1), 4, 10 + yo, 8, 1);
  // hair
  const hy = yo;
  if (face === "up") {
    P(a.hair, 3, 2 + hy, 10, 9);
    if (a.hairStyle === "long") P(a.hair, 3, 11 + hy, 10, 6);
    if (a.hairStyle === "bun") P(a.hair, 6, 0 + hy, 4, 3);
    P(hairD, 4, 8 + hy, 8, 1);
  } else {
    P(a.hair, 3, 2 + hy, 10, 3);
    P(a.hair, 3, 4 + hy, 2, 3);
    P(a.hair, 11, 4 + hy, 2, 3);
    if (a.hairStyle === "long") {
      if (face === "down") {
        P(a.hair, 3, 5 + hy, 2, 10);
        P(a.hair, 11, 5 + hy, 2, 10);
      } else {
        P(a.hair, face === "left" ? 9 : 3, 5 + hy, 4, 10);
      }
    }
    if (a.hairStyle === "bun") P(a.hair, 6, 0 + hy, 4, 3);
    if (face === "left") P(a.hair, 9, 4 + hy, 4, 6);
    if (face === "right") P(a.hair, 3, 4 + hy, 4, 6);
    P(hairD, 4, 4 + hy, 8, 1);
    // face
    const eye = "#2b2233";
    if (face === "down") {
      P(eye, 5, 7 + hy, 1, 2);
      P(eye, 10, 7 + hy, 1, 2);
      P("#f29aa8", 4, 9 + hy, 1, 1);
      P("#f29aa8", 11, 9 + hy, 1, 1);
      if (special === "wave") P("#c45a6a", 7, 10 + hy, 2, 1);
    } else if (face === "left") {
      P(eye, 5, 7 + hy, 1, 2);
      P("#f29aa8", 6, 9 + hy, 1, 1);
    } else {
      P(eye, 10, 7 + hy, 1, 2);
      P("#f29aa8", 9, 9 + hy, 1, 1);
    }
  }
}

export function makeCharacterSheet(scene: Phaser.Scene, key: string, a: Appearance) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const [cv, c] = canvas(FRAME_W * FRAMES.count, FRAME_H);
  const dirs = ["down", "left", "right", "up"] as const;
  dirs.forEach((d, di) => {
    for (let s = 0; s < 4; s++) drawChar(c, (di * 4 + s) * FRAME_W, d, s, null, a);
  });
  const specials = ["wave", "sit", "hugA", "hugB", "handsA", "handsB"];
  specials.forEach((sp, i) => drawChar(c, (16 + i) * FRAME_W, "down", 0, sp, a));
  const tex = scene.textures.addCanvas(key, cv)!;
  for (let i = 0; i < FRAMES.count; i++) tex.add(i, 0, i * FRAME_W, 0, FRAME_W, FRAME_H);
}

/** Draw a standing preview of a character (used by the character creator). */
export function renderCharacterPreview(target: HTMLCanvasElement, a: Appearance, dir: "down" | "left" | "right" | "up" = "down") {
  target.width = FRAME_W;
  target.height = FRAME_H;
  const ctx = target.getContext("2d")!;
  ctx.clearRect(0, 0, FRAME_W, FRAME_H);
  drawChar(ctx, 0, dir, 0, null, a);
}
