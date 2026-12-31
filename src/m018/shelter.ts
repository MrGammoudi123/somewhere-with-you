import type Phaser from "phaser";
import type { Avatar } from "@/game/avatar";
import type { Appearance } from "@/db/schema";
import { FRAME } from "@/game/character";

type Image = Phaser.GameObjects.Image;
const names = Object.fromEntries(Object.entries(FRAME).map(([k, v]) => [v, k]));
const bounds = new WeakMap<Phaser.Textures.Frame, number>();
// Read the painted hairline once per sheet frame, including hats and seated frames.
function crown(a: Avatar) {
  const f = a.sprite.frame;
  let inset = bounds.get(f);
  if (inset === undefined) {
    const src = f.source.image;
    const pixels =
      src instanceof HTMLCanvasElement ? src.getContext("2d")?.getImageData(f.cutX, f.cutY, f.cutWidth, f.cutHeight).data : null;
    const n = pixels?.findIndex((v, i) => i % 4 === 3 && v > 80) ?? -1;
    inset = n < 0 ? 0 : Math.floor(n / (4 * f.cutWidth));
    bounds.set(f, inset);
  }
  return Math.round(a.sprite.y - f.height + inset);
}

export function share(distance: number, previous: boolean) {
  return distance < (previous ? 30 : 23);
}

export class Shelter {
  open = 0;
  bottom = 0;
  half = 0;
  private side = 1;
  constructor(
    private roof: Image,
    private rear: Phaser.GameObjects.Graphics,
    private grip: Phaser.GameObjects.Graphics,
  ) {}
  get rim() {
    return this.roof.y;
  }
  covers(x: number, y: number) {
    return this.open > 0.4 && Math.abs(x - this.roof.x) < this.half && y >= this.roof.y - 7 && y <= this.bottom;
  }
  draw(
    a: Avatar | undefined,
    look: Appearance | undefined,
    other: Avatar | undefined,
    pair: boolean,
    on: boolean,
    dt: number,
    time: number,
    calm: boolean,
  ) {
    const roof = this.roof,
      rear = this.rear.clear(),
      hand = this.grip.clear();
    this.open = !a ? 0 : calm ? Number(on) : clamp01(this.open + (on ? dt : -dt) / 320);
    roof.setVisible(this.open > 0);
    if (!a || !this.open || !look) return;
    const s = a.sprite,
      frame = names[Number(s.frame.name)] ?? a.dir;
    const sit = frame.includes("sit"),
      step = frame.endsWith("walk1") || frame.endsWith("walk3");
    const dx = other ? other.sprite.x - s.x : 0;
    if (Math.abs(dx) > 4) this.side = dx > 0 ? -1 : 1;
    else if (!pair) this.side = frame.startsWith("left") ? -1 : 1;
    const sign = this.side,
      x = s.x + sign * 8,
      y = s.y - (sit ? 8 : 10) - (step ? 1 : 0);
    const top = Math.min(
      crown(a),
      other && (pair || (Math.abs(dx) < 23 && Math.abs(s.y - other.sprite.y) < 40)) ? crown(other) : Infinity,
    );
    const k = 1 - (1 - this.open) ** 3;
    const cx = Math.round(s.x + (pair ? dx * 0.5 : sign * 1.5) * k + sign * 8 * (1 - k));
    const cy = top - 2 - (step ? 1 : 0);
    const z = Math.min(s.depth, other?.sprite.depth ?? Infinity) - 0.6;
    this.bottom = Math.max(s.y, pair && other ? other.sprite.y : s.y);
    this.half = (pair ? Math.max(15, Math.abs(dx) / 2 + 11) : 14) * k;
    roof
      .setPosition(cx, cy)
      .setDepth(z + 0.1)
      .setScale((2 * this.half) / roof.width, 0.35 + 0.65 * k)
      .setAlpha(this.open)
      .setAngle(calm ? 0 : Math.sin(time / 870) * 2 + (pair ? Math.sign(dx) * 2 : -1));
    rear.setDepth(z).setAlpha(this.open);
    // The full shaft stays behind BOTH bodies, even when crossing paths.
    rear.fillStyle(0x543446);
    let previous = cx;
    for (let i = 0; i <= y - cy + 4; i++) {
      const px = Math.round(x + (cx - x) * Math.max(0, 1 - i / 6));
      rear.fillRect(Math.min(previous, px), cy - 4 + i, 1 + Math.abs(px - previous), 1);
      previous = px;
    }
    hand.setDepth(s.depth + 0.2).setAlpha(this.open);
    if (!other || Math.abs(other.sprite.x - x) > 11 || Math.abs(other.sprite.y - y - 15) > 15) {
      hand
        .fillStyle(0x4d3041)
        .fillRect(x - 1, y - 1, 3, 4)
        .fillRect(x - 1, y + 3, 3, 1);
      hand.fillStyle(0xffc36c).fillRect(x, y + 1, 1, 2);
      hand.fillStyle(parseInt(look.outfit.slice(1), 16)).fillRect(sign > 0 ? x - 4 : x + 1, y, 4, 2);
      hand.fillStyle(parseInt(look.skin.slice(1), 16)).fillRect(x - 1, y - 1, 3, 2);
    }
    if (!calm && on) {
      const phase = (time % 850) / 850;
      rear
        .fillStyle(0xc8eeff, 0.85)
        .fillRect(Math.round(cx + (this.half - 2) * (Math.floor(time / 850) % 2 ? 1 : -1)), cy + Math.floor(phase * phase * 11), 1, 2);
    }
    a.label.y = cy - 14;
    if (pair && other) {
      other.label.y = cy - 14;
      if (a.label.visible && other.label.visible && Math.abs(dx) < (a.label.width + other.label.width) / 2 + 2)
        other.label.y -= a.label.height;
    }
  }
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
