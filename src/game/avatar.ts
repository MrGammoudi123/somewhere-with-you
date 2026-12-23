import Phaser from "phaser";
import type { Dir } from "./bridge";
import { FRAME, FRAME_H } from "./character";

export const FONT = '"Jersey 15", ui-rounded, system-ui, sans-serif';
export const BODY_FONT = '"Nunito Variable", ui-rounded, system-ui, sans-serif';

export class Avatar {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  bubble?: Phaser.GameObjects.Container;
  private bubbleTimer?: Phaser.Time.TimerEvent;
  waveUntil = 0;
  dir: Dir = "down";
  /**
   * During a film, speak sideways (-1 left, 1 right) and never above `ceiling`, so nothing covers
   * it. `hush` hides the bubble on narrow screens, where the chat line under the seats says it.
   */
  side: -1 | 0 | 1 = 0;
  ceiling = 0;
  hush = false;
  private bubbleSize = { w: 0, h: 0 };
  /** Visual-only offset, eased back to zero: sitting and standing glide without lying about the position. */
  ox = 0;
  oy = 0;
  private blinkSeed = Math.random() * 3000;

  constructor(private scene: Phaser.Scene, key: string, name: string, public x: number, public y: number, private mine: boolean) {
    this.shadow = scene.add.ellipse(x, y, 13, 5, 0x18142e, 0.3);
    this.sprite = scene.add.sprite(x, y, key, 0).setOrigin(0.5, 1);
    this.label = scene.add.text(x, y, name, { fontFamily: FONT, fontSize: "10px", color: mine ? "#ffe9f1" : "#fff0c9", stroke: "#1b1534", strokeThickness: 2 }).setOrigin(0.5, 1).setResolution(5).setDepth(9500);
    this.label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  glideFrom(x: number, y: number) {
    this.ox = x - this.x;
    this.oy = y - this.y;
  }

  frameFor(pose: string, dir: Dir, moving: boolean, t: number): string {
    const two = Math.floor(t / 480) % 2;
    if (pose === "hug-a" || pose === "hug-b") return `${pose}${two}`;
    if (pose === "hands-a" || pose === "hands-b" || pose === "flower-a" || pose === "flower-b") return pose;
    if (pose === "sit") return `${dir}-sit${Math.floor(t / 1100) % 2}`;
    if (pose === "work") return `work${Math.floor(t / 150) % 2}`;
    if (t < this.waveUntil) return `wave${Math.floor(t / 170) % 2}`;
    if (moving) return `${dir}-walk${Math.floor(t / 125) % 4}`;
    if ((t + this.blinkSeed) % 3300 < 130) return `${dir}-blink`;
    return `${dir}-idle${Math.floor((t + this.blinkSeed) / 640) % 2}`;
  }

  render(frame: string, pose: string, dir: Dir, t: number, dt: number, showLabel: boolean) {
    this.dir = dir;
    const k = Math.pow(0.0004, dt);
    this.ox *= k; this.oy *= k;
    const hop = Math.min(5, Math.hypot(this.ox, this.oy) * 0.35);
    const x = Math.round(this.x + this.ox), y = Math.round(this.y + this.oy), sit = pose === "sit";
    // Benches and sofas are drawn behind whoever sits on them.
    const depth = this.y + (sit && dir === "down" ? 9 : sit ? 2 : 0);
    this.sprite.setPosition(x, Math.round(y - hop)).setFrame(FRAME[frame] ?? 0).setDepth(depth);
    this.shadow.setPosition(x, y - 1).setDepth(depth - 1).setVisible(this.sprite.visible && !sit);
    const top = y - FRAME_H + (sit ? 2 : 0);
    this.label.setPosition(x, top).setVisible(this.sprite.visible && showLabel);
    if (this.side) this.bubble?.setPosition(x + this.side * (this.bubbleSize.w + 10), Math.max(y - 8, this.ceiling + this.bubbleSize.h + 5));
    else this.bubble?.setPosition(x, top - (showLabel ? 9 : 2));
    this.bubble?.setVisible(this.sprite.visible && !this.hush);
  }

  setShown(v: boolean) {
    this.sprite.setVisible(v);
    if (!v) { this.shadow.setVisible(false); this.label.setVisible(false); this.bubble?.setVisible(false); }
  }

  say(text: string) {
    this.bubble?.destroy();
    this.bubbleTimer?.remove();
    const s = this.scene;
    const t = s.add.text(0, 0, text, { fontFamily: BODY_FONT, fontSize: "8px", fontStyle: "600", color: "#3a2a55", wordWrap: { width: 96, useAdvancedWrap: true }, align: "center" }).setOrigin(0.5, 1).setResolution(5);
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const w = Math.ceil(t.width / 2) + 5, h = Math.ceil(t.height) + 5, fill = this.mine ? 0xffeef4 : 0xfff8e4, edge = 0x4a3270;
    this.bubbleSize = { w, h };
    const g = s.add.graphics();
    // stepped pixel corners and a small tail
    g.fillStyle(edge).fillRect(-w + 1, -h - 4, w * 2 - 2, h + 1).fillRect(-w, -h - 3, w * 2, h - 1).fillRect(-3, -3, 6, 2).fillRect(-2, -1, 4, 1);
    g.fillStyle(fill).fillRect(-w + 2, -h - 3, w * 2 - 4, h - 1).fillRect(-w + 1, -h - 2, w * 2 - 2, h - 3).fillRect(-2, -4, 4, 2).fillRect(-1, -2, 2, 1);
    t.setY(-6);
    const box = s.add.container(this.x, this.y - FRAME_H, [g, t]).setDepth(9600).setScale(0.6);
    s.tweens.add({ targets: box, scale: 1, duration: 170, ease: "Back.easeOut" });
    this.bubble = box;
    this.bubbleTimer = s.time.delayedCall(Math.min(10000, 3200 + text.length * 75), () => {
      s.tweens.add({ targets: box, alpha: 0, duration: 260, onComplete: () => { box.destroy(); if (this.bubble === box) this.bubble = undefined; } });
    });
  }

  destroy() {
    this.bubbleTimer?.remove();
    for (const o of [this.sprite, this.shadow, this.label, this.bubble]) o?.destroy();
  }
}
