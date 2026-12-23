/**
 * Pixel sprites for the shared Secret Garden. One texture per growth stage (0 = empty soil,
 * 5 = full bloom). Drawn at native 16px tile scale and rendered with nearest-neighbour filtering.
 */
import Phaser from "phaser";

export const GARDEN_TREE_W = 32;
export const GARDEN_TREE_H = 40;

type Ctx = CanvasRenderingContext2D;
const R = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

function soil(c: Ctx) {
  R(c, "#7a4f32", 7, 33, 18, 5);
  R(c, "#5c3a25", 7, 37, 18, 1);
  R(c, "#9a6842", 9, 33, 5, 1);
  R(c, "#9a6842", 18, 34, 4, 1);
  R(c, "#f2e2c4", 13, 32, 3, 1); // a small pale stone marks the spot
}

function sprout(c: Ctx, h: number) {
  soil(c);
  const top = 33 - h;
  R(c, "#3f9660", 15, top, 2, h);
  R(c, "#58b878", 11, top + 1, 4, 2);
  R(c, "#58b878", 17, top + 2, 4, 2);
  R(c, "#7ed39a", 12, top, 2, 1);
}

function sapling(c: Ctx) {
  soil(c);
  R(c, "#6b4630", 15, 22, 3, 11);
  R(c, "#4e3322", 15, 22, 1, 11);
  R(c, "#2f7a4f", 9, 12, 15, 11);
  R(c, "#3f9660", 11, 9, 11, 5);
  R(c, "#58b878", 12, 13, 4, 3);
  R(c, "#235f3e", 9, 20, 15, 3);
}

function youngTree(c: Ctx) {
  soil(c);
  R(c, "#6b4630", 14, 20, 4, 13);
  R(c, "#4e3322", 14, 20, 1, 13);
  R(c, "#2f7a4f", 6, 9, 21, 14);
  R(c, "#3f9660", 8, 5, 17, 6);
  R(c, "#58b878", 9, 10, 5, 3);
  R(c, "#235f3e", 6, 20, 21, 3);
  for (const [x, y] of [[8, 12], [18, 9], [13, 16], [22, 17]]) {
    R(c, "#ffb6d3", x, y, 2, 2);
  }
}

function bloom(c: Ctx) {
  soil(c);
  R(c, "#6b4630", 13, 20, 5, 13);
  R(c, "#8a5d42", 14, 20, 1, 13);
  const blobs: [number, number, number, number][] = [[2, 4, 27, 14], [5, 1, 21, 8], [0, 12, 10, 9], [22, 11, 10, 9], [9, 17, 15, 6]];
  for (const [x, y, w, h] of blobs) R(c, "#f4a6c6", x, y, w, h);
  for (const [x, y, w, h] of blobs) R(c, "#ffc9de", x + 2, y + 1, Math.floor(w / 2), Math.max(1, Math.floor(h / 3)));
  for (let i = 0; i < 16; i++) R(c, "#fff0f6", 3 + ((i * 7) % 26), 3 + ((i * 5) % 16), 1, 1);
  R(c, "#ffe27a", 15, 8, 1, 1);
  R(c, "#ffe27a", 24, 15, 1, 1);
  // petals fallen around the base
  for (const [x, y] of [[6, 35], [24, 36], [16, 34], [29, 33]]) R(c, "#ff9cc0", x, y, 2, 1);
}

const DRAW = [soil, (c: Ctx) => sprout(c, 3), (c: Ctx) => sprout(c, 8), sapling, youngTree, bloom];

/** Creates textures "garden-0".."garden-5". Safe to call more than once. */
export function makeGardenTrees(scene: Phaser.Scene) {
  DRAW.forEach((draw, stage) => {
    const key = `garden-${stage}`;
    if (scene.textures.exists(key)) return;
    const cv = document.createElement("canvas");
    cv.width = GARDEN_TREE_W;
    cv.height = GARDEN_TREE_H;
    const c = cv.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    draw(c);
    scene.textures.addCanvas(key, cv)!.setFilter(Phaser.Textures.FilterMode.NEAREST);
  });
}
