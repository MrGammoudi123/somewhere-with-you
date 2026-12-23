import Phaser from "phaser";
import { buildMap, collides, GARDEN_TREE_TILE, MAP_H, MAP_W, TILE, zoneAt, type WorldMap } from "./map";
import { FRAMES, FRAME_H, makeBuilding, makeCharacterSheet, makeGround, makeProps } from "./art";
import { GALLERY, GALLERY_DOOR, galleryCollides, inGallery } from "./gallery";
import { drawGallery, drawLibraryDoor } from "./gallery-art";
import type { CoupleKind, Dir, GameBridge } from "./bridge";
import { makeGardenTrees } from "./coop-art";
import { play as sfx } from "./sfx";

const SPEED = 62; // native px / second
const EMOJI: Record<string, string> = { wave: "👋", heart: "❤️", laugh: "😂", flower: "🌸", sparkle: "✨", sleepy: "💤" };

/** [hour, rgb] keyframes for the multiply light overlay */
const LIGHT: [number, [number, number, number]][] = [
  [0, [0x34, 0x3e, 0x78]],
  [5, [0x38, 0x42, 0x7e]],
  [6.5, [0xd8, 0xa0, 0xb0]],
  [8, [255, 255, 255]],
  [17, [255, 255, 255]],
  [18.5, [255, 186, 140]],
  [20, [0x86, 0x68, 0xa8]],
  [21.5, [0x38, 0x42, 0x7e]],
  [24, [0x34, 0x3e, 0x78]],
];

function lightAt(hour: number): { color: number; night: number } {
  for (let i = 0; i < LIGHT.length - 1; i++) {
    const [h0, c0] = LIGHT[i], [h1, c1] = LIGHT[i + 1];
    if (hour >= h0 && hour <= h1) {
      const t = (hour - h0) / (h1 - h0);
      const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * t));
      const lum = (c[0] + c[1] + c[2]) / (3 * 255);
      return { color: (c[0] << 16) | (c[1] << 8) | c[2], night: Math.max(0, Math.min(1, (0.95 - lum) / 0.45)) };
    }
  }
  return { color: 0xffffff, night: 0 };
}

class Avatar {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  bubble?: Phaser.GameObjects.Text;
  bubbleTimer?: Phaser.Time.TimerEvent;
  waveUntil = 0;
  x: number;
  y: number;
  dir: Dir = "down";

  constructor(private scene: Phaser.Scene, public key: string, name: string, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.shadow = scene.add.ellipse(x, y, 10, 4, 0x000000, 0.28).setDepth(y - 1);
    this.sprite = scene.add.sprite(x, y, key, 0).setOrigin(0.5, 1);
    this.label = scene.add
      .text(x, y - FRAME_H - 3, name, { fontFamily: "ui-rounded, system-ui, sans-serif", fontSize: "7px", color: "#ffffff", stroke: "#2a2145", strokeThickness: 2 })
      .setOrigin(0.5, 1)
      .setResolution(4);
    this.label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  frameFor(pose: string, dir: Dir, moving: boolean, t: number): number {
    if (pose === "hug-a") return FRAMES.hugA;
    if (pose === "hug-b") return FRAMES.hugB;
    if (pose === "hands-a") return FRAMES.handsA;
    if (pose === "hands-b") return FRAMES.handsB;
    if (pose === "sit") return FRAMES.sit;
    if (t < this.waveUntil) return Math.floor(t / 220) % 2 ? FRAMES.wave : FRAMES.down;
    const base = FRAMES[dir];
    return base + (moving ? [0, 1, 0, 3][Math.floor(t / 140) % 4] : 0);
  }

  render(pose: string, dir: Dir, moving: boolean, t: number) {
    this.dir = dir;
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setFrame(this.frameFor(pose, dir, moving, t));
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y) - 1).setDepth(this.y - 1);
    // idle breathing
    const breathe = !moving && pose === "none" ? 1 + Math.sin(t / 450) * 0.025 : 1;
    this.sprite.setScale(1, breathe);
    const lift = pose === "sit" ? 8 : 0;
    this.label.setPosition(Math.round(this.x), Math.round(this.y) - FRAME_H - 2 + lift).setDepth(9500);
    if (this.bubble) this.bubble.setPosition(Math.round(this.x), Math.round(this.y) - FRAME_H - 11 + lift).setDepth(9600);
  }

  say(text: string) {
    this.bubble?.destroy();
    this.bubbleTimer?.remove();
    this.bubble = this.scene.add
      .text(this.x, this.y - FRAME_H - 11, text, {
        fontFamily: "ui-rounded, system-ui, sans-serif",
        fontSize: "7px",
        color: "#3a2a55",
        backgroundColor: "#fffaf0",
        padding: { x: 3, y: 2 },
        wordWrap: { width: 84 },
        align: "center",
      })
      .setOrigin(0.5, 1)
      .setResolution(4);
    this.bubble.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.bubbleTimer = this.scene.time.delayedCall(Math.min(9000, 2800 + text.length * 70), () => {
      this.bubble?.destroy();
      this.bubble = undefined;
    });
  }

  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
    this.label.destroy();
    this.bubble?.destroy();
  }
}

class WorldScene extends Phaser.Scene {
  bridge!: GameBridge;
  map!: WorldMap;
  me!: Avatar;
  partner?: Avatar;
  partnerKey = "";
  partnerName = "";
  pose = "none";
  poseUntil = 0;
  dir: Dir = "down";
  moving = false;
  keys!: { up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key; w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key };
  waterImgs: Phaser.GameObjects.Image[] = [];
  waterFrame = 0;
  midnightTrail!: Phaser.GameObjects.Graphics;
  light!: Phaser.GameObjects.Rectangle;
  glows: Phaser.GameObjects.Image[] = [];
  fireflies: { s: Phaser.GameObjects.Image; ox: number; oy: number; p: number }[] = [];
  petals: { s: Phaser.GameObjects.Image; vy: number; ph: number }[] = [];
  lastEmoteAt = -1;
  lastZone = "";
  zoneTimer = 0;
  room = false;
  islandMask!: Phaser.GameObjects.Rectangle;
  gardenTree?: Phaser.GameObjects.Image;
  gardenStage = -1;

  constructor() {
    super("world");
  }

  create() {
    this.bridge = this.registry.get("bridge") as GameBridge;
    const b = this.bridge;
    this.map = buildMap();
    this.textures.each((t: Phaser.Textures.Texture) => t.setFilter(Phaser.Textures.FilterMode.NEAREST), this);

    makeGround(this, this.map);
    makeProps(this);
    this.add.image(0, 0, "ground").setOrigin(0).setDepth(-10);

    this.map.ground.forEach((row, ty) =>
      row.forEach((k, tx) => {
        if (k === "water") this.waterImgs.push(this.add.image(tx * TILE, ty * TILE, "water0").setOrigin(0).setDepth(-9));
      }),
    );
    this.time.addEvent({
      delay: 380,
      loop: true,
      callback: () => {
        this.waterFrame = (this.waterFrame + 1) % 4;
        for (const w of this.waterImgs) w.setTexture(`water${this.waterFrame}`);
      },
    });

    for (const o of this.map.objects) {
      let key: string = o.kind;
      if (o.kind === "building") {
        key = `bld-${o.variant}`;
        if (!this.textures.exists(key)) makeBuilding(this, key, o.variant!, o.w, o.h);
      }
      const bottom = (o.ty + o.h) * TILE;
      const img = this.add.image(o.tx * TILE, bottom, key).setOrigin(0, 1);
      img.setDepth(o.kind === "building" ? bottom - TILE : bottom);
      if (o.kind === "lamp") this.glows.push(this.add.image(o.tx * TILE + 8, bottom - 22, "glow").setBlendMode(Phaser.BlendModes.ADD).setDepth(9001).setAlpha(0));
      if (o.kind === "building") this.glows.push(this.add.image(o.tx * TILE + (o.w * TILE) / 2, bottom - 8, "glow").setScale(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(9001).setAlpha(0));
    }

    // Shared Secret Garden tree: its texture follows the co-op stage from the server.
    makeGardenTrees(this);
    this.gardenTree = this.add
      .image((GARDEN_TREE_TILE.tx + 0.5) * TILE, (GARDEN_TREE_TILE.ty + 1) * TILE, "garden-0")
      .setOrigin(0.5, 1)
      .setDepth((GARDEN_TREE_TILE.ty + 1) * TILE);

    drawLibraryDoor(this);
    drawGallery(this);
    // Keep the separate room isolated even on screens wider than its camera view.
    this.islandMask = this.add.rectangle(-2048,-2048,GALLERY.x+2048,4096,0x1d2342).setOrigin(0).setDepth(9998).setVisible(false);

    // Non-colliding pixel guide lights follow the existing walkable avenue around the fountain.
    this.midnightTrail = this.add.graphics().setDepth(9004);
    // lighting overlay (multiply)
    this.light = this.add.rectangle(0, 0, MAP_W * TILE, MAP_H * TILE, 0xffffff).setOrigin(0).setDepth(9000).setBlendMode(Phaser.BlendModes.MULTIPLY);

    // ambient: fireflies + falling sakura petals
    for (let i = 0; i < 42; i++) {
      const ox = 20 + Math.random() * (MAP_W * TILE - 40), oy = 20 + Math.random() * (34 * TILE);
      const s = this.add.image(ox, oy, "firefly").setBlendMode(Phaser.BlendModes.ADD).setDepth(9002).setAlpha(0);
      this.fireflies.push({ s, ox, oy, p: Math.random() * 10 });
    }
    for (let i = 0; i < 26; i++) {
      const s = this.add.image(0, 0, "petal").setDepth(9003).setAlpha(0.9);
      this.petals.push({ s, vy: 7 + Math.random() * 9, ph: Math.random() * 10 });
    }

    // avatars
    makeCharacterSheet(this, "char-me", b.me.appearance);
    this.textures.get("char-me").setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.me = new Avatar(this, "char-me", b.me.name, b.local.x, b.local.y);
    this.dir = b.local.dir;

    this.room = inGallery(b.local);
    this.cameras.main.setRoundPixels(true);
    this.updateCameraBounds();
    this.scale.on("resize", () => this.updateCameraBounds());

    const kb = this.input.keyboard!;
    kb.disableGlobalCapture();
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: kb.addKey(K.UP), down: kb.addKey(K.DOWN), left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT),
      w: kb.addKey(K.W), a: kb.addKey(K.A), s: kb.addKey(K.S), d: kb.addKey(K.D),
    };

    b.scene = {
      showBubble: (mine, text) => (mine ? this.me : this.partner)?.say(text),
      showEmote: (mine, e) => this.showEmote(mine, e),
      localEmote: (e) => this.showEmote(true, e),
      playCouple: (kind, init, ax, ay) => this.playCouple(kind, init, ax, ay),
      coopFx: (kind, stage) => this.coopFx(kind, stage),
      toggleSit: () => {
        if (this.pose === "sit") {
          this.pose = "none";
          return false;
        }
        if (this.pose !== "none") return false;
        this.pose = "sit";
        return true;
      },
      canInteract: () => this.pose === "none",
      teleport: (x, y, dir) => this.teleport(x, y, dir),
      nearPartner: () => !!this.partner && this.partner.sprite.visible && Math.hypot(this.partner.x - this.me.x, this.partner.y - this.me.y) <= 56,
    };
  }

  updateCameraBounds() {
    const cam = this.cameras.main;
    const w = this.scale.width, h = this.scale.height;
    this.islandMask.setVisible(this.room);
    if (this.room) {
      // Frame the whole room in the space between the top HUD and bottom controls.
      const fit = Math.min((w-32)/GALLERY.w, (h-300)/GALLERY.h);
      cam.stopFollow();
      cam.removeBounds();
      cam.setZoom(Math.max(.75, Math.min(3, Math.floor(fit*4)/4)));
      cam.centerOn(GALLERY.x + GALLERY.w/2, GALLERY.y + GALLERY.h/2 + 8);
    } else {
      cam.setZoom(Math.max(2, Math.min(4, Math.floor(Math.min(w / 300, h / 190)))));
      cam.setBounds(0, 0, MAP_W*TILE, MAP_H*TILE);
      cam.startFollow(this.me.sprite,true,.1,.1);
      cam.centerOn(this.me.x,this.me.y);
    }
  }

  teleport(x: number, y: number, dir: Dir) {
    this.tweens.killTweensOf(this.me);
    this.pose = "none";
    this.me.x = x; this.me.y = y; this.dir = dir;
    this.room = inGallery({ x, y });
    this.me.render("none", dir, false, this.time.now);
    this.updateCameraBounds();
    const zone = this.room ? "gallery" : zoneAt(Math.floor(x / TILE), Math.floor(y / TILE))?.id ?? "wild";
    this.lastZone = zone;
    this.bridge.local = {x,y,dir,moving:false,pose:"none",zone};
    this.bridge.onZone(zone);
  }

  blocked(x: number, y: number) {
    return this.room ? galleryCollides({x,y}) : collides(this.map,x,y);
  }

  showEmote(mine: boolean, e: string) {
    const av = mine ? this.me : this.partner;
    if (!av) return;
    if (e === "wave") av.waveUntil = this.time.now + 2000;
    const t = this.add.text(av.x, av.y - FRAME_H - 14, EMOJI[e] ?? "✨", { fontSize: "10px" }).setOrigin(0.5, 1).setDepth(9700).setResolution(4);
    this.tweens.add({ targets: t, y: t.y - 14, alpha: 0, duration: 2200, ease: "Sine.easeOut", onUpdate: () => (t.x = av.x), onComplete: () => t.destroy() });
    if (e === "heart" || e === "sparkle") this.burst(av.x, av.y - 16, e === "heart" ? "heart" : "sparkle", 5);
  }

  burst(x: number, y: number, key: string, n: number) {
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x + (Math.random() - 0.5) * 16, y, key).setDepth(9700);
      this.tweens.add({
        targets: s,
        y: y - 18 - Math.random() * 16,
        x: s.x + (Math.random() - 0.5) * 12,
        alpha: 0,
        delay: i * 120,
        duration: 1400,
        ease: "Sine.easeOut",
        onComplete: () => s.destroy(),
      });
    }
  }

  /** Celebration for a completed co-op step. Triggered from the shared server snapshot, so both players see it. */
  coopFx(kind: "garden" | "coffee", stage: number) {
    if (this.room) return;
    if (kind === "garden") {
      const x = (GARDEN_TREE_TILE.tx + 0.5) * TILE, y = (GARDEN_TREE_TILE.ty + 0.5) * TILE;
      this.burst(x, y - 26, "sparkle", stage === 1 ? 4 : 9);
      if (stage > 1) this.burst(x, y - 22, "heart", 4);
      if (this.gardenTree) this.tweens.add({ targets: this.gardenTree, scaleY: 1.12, scaleX: 0.94, duration: 180, yoyo: true, ease: "Sine.easeInOut" });
      sfx(stage === 1 ? "pop" : "chime");
    } else {
      // Café door, on the south side of the building.
      const x = 12 * TILE + 8, y = 23 * TILE - 6;
      this.burst(x, y, "heart", 6);
      sfx("chime");
    }
  }

  /** Both clients call this with the same anchor, so the two characters align by construction. */
  playCouple(kind: CoupleKind, initiator: boolean, ax: number, ay: number) {
    if (inGallery({x:ax,y:ay}) !== this.room) return;
    const off = kind === "hug" ? 6 : 8;
    const tx = ax + (initiator ? -off : off);
    this.pose = `${kind}-${initiator ? "a" : "b"}`;
    const dur = kind === "hug" ? 3800 : 6500;
    this.poseUntil = this.time.now + dur;
    this.tweens.add({ targets: this.me, x: tx, y: ay, duration: 260, ease: "Sine.easeInOut" });
    this.time.delayedCall(400, () => this.burst(ax, ay - 14, "heart", kind === "hug" ? 7 : 4));
    if (kind === "hug") this.time.delayedCall(1800, () => this.burst(ax, ay - 14, "heart", 5));
  }

  update(time: number, delta: number) {
    const b = this.bridge;
    const dt = Math.min(delta, 50) / 1000;
    const typing = ["INPUT", "TEXTAREA"].includes((document.activeElement?.tagName ?? "").toUpperCase());

    // --- input
    let ix = 0, iy = 0;
    if (!typing) {
      if (this.keys.left.isDown || this.keys.a.isDown) ix -= 1;
      if (this.keys.right.isDown || this.keys.d.isDown) ix += 1;
      if (this.keys.up.isDown || this.keys.w.isDown) iy -= 1;
      if (this.keys.down.isDown || this.keys.s.isDown) iy += 1;
    }
    if (b.joystick.x || b.joystick.y) {
      ix = b.joystick.x;
      iy = b.joystick.y;
    }
    const wantsMove = Math.abs(ix) + Math.abs(iy) > 0.15;

    if (this.pose.includes("-") && time > this.poseUntil) this.pose = "none";
    if (this.pose === "sit" && wantsMove) this.pose = "none";
    const locked = this.pose !== "none" || b.galleryCardOpen;

    this.moving = false;
    if (!locked && wantsMove) {
      const len = Math.hypot(ix, iy) || 1;
      const mag = Math.min(1, len);
      const vx = (ix / len) * SPEED * mag * dt, vy = (iy / len) * SPEED * mag * dt;
      if (!this.blocked(this.me.x + vx, this.me.y)) this.me.x += vx;
      if (!this.blocked(this.me.x, this.me.y + vy)) this.me.y += vy;
      this.moving = true;
      this.dir = Math.abs(ix) > Math.abs(iy) ? (ix > 0 ? "right" : "left") : iy > 0 ? "down" : "up";
    }
    if (!this.room) {
      this.me.x = Phaser.Math.Clamp(this.me.x, 8, MAP_W * TILE - 8);
      this.me.y = Phaser.Math.Clamp(this.me.y, 8, MAP_H * TILE - 2);
    }
    if (this.pose.endsWith("-a") && this.pose.startsWith("hug")) this.dir = "right";
    this.me.render(this.pose, this.dir, this.moving, time);

    // --- zones
    this.zoneTimer += delta;
    if (this.zoneTimer > 200) {
      this.zoneTimer = 0;
      const z = this.room ? "gallery" : zoneAt(Math.floor(this.me.x / TILE), Math.floor(this.me.y / TILE))?.id ?? "wild";
      if (z !== this.lastZone) {
        this.lastZone = z;
        b.onZone(z);
      }
    }
    b.local = { x: this.me.x, y: this.me.y, dir: this.dir, moving: this.moving, pose: this.pose, zone: this.lastZone || "arrival" };

    // --- partner
    const p = b.partner;
    if (p && p.online && inGallery(p) === this.room) {
      if (!this.partner || this.partnerName !== p.name || this.partnerKey !== JSON.stringify(p.appearance)) {
        this.partner?.destroy();
        this.partnerKey = JSON.stringify(p.appearance);
        this.partnerName = p.name;
        makeCharacterSheet(this, "char-partner", p.appearance);
        this.textures.get("char-partner").setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.partner = new Avatar(this, "char-partner", p.name, p.x, p.y);
        this.lastEmoteAt = p.emoteAt; // don't replay old emotes
      }
      const av = this.partner;
      av.sprite.setVisible(true);
      av.shadow.setVisible(true);
      av.label.setVisible(true);
      const d = Math.hypot(p.x - av.x, p.y - av.y);
      if (d > 140) {
        av.x = p.x;
        av.y = p.y;
      } else {
        const k = 1 - Math.pow(0.0005, dt);
        av.x += (p.x - av.x) * k;
        av.y += (p.y - av.y) * k;
      }
      av.render(p.pose, p.dir, p.moving || d > 1.2, time);
      if (p.emoteAt > this.lastEmoteAt && p.emote) {
        this.lastEmoteAt = p.emoteAt;
        this.showEmote(false, p.emote);
      }
    } else if (this.partner) {
      this.partner.sprite.setVisible(false);
      this.partner.shadow.setVisible(false);
      this.partner.label.setVisible(false);
      this.partner.bubble?.setVisible(false);
    }

    // M007 guide: bridge halves and a continuous route around the plaza fountain.
    const guide = this.midnightTrail;
    guide.clear();
    const route = [[29.5,35],[29.5,32],[29.5,29],[27.5,27],[27.5,24],[27.5,21],[29.5,19],[29.5,16],[29.5,13],[29.5,10],[29.5,7],[29.5,4.5]];
    for (const [x,y] of route) {
      const px = Math.round(x*TILE), py = Math.round(y*TILE);
      guide.fillStyle(0xffc568, 0.16).fillRect(px-5,py-5,10,10);
      guide.fillStyle(0xffe4a6, 0.95).fillRect(px-1,py-2,3,4);
    }
    for (const [i, role] of (["host","guest"] as const).entries()) {
      const x = (28.5+i*2)*TILE, y = 37.5*TILE;
      const lit = b.midnight.lit[role] || b.midnight.celebration;
      guide.fillStyle(lit ? 0xffd17c : 0x63667c, 1).fillRect(x-4,y-5,8,10);
      if (lit) guide.fillStyle(0xffe6aa, .3).fillRect(x-9,y-10,18,20);
    }
    for (const x of [488,504,520,536,552,568]) {
      guide.fillStyle(0xffd58c,.22).fillRect(x-4,132,8,8);
      guide.fillStyle(0xffecbd,1).fillRect(x-1,135,3,3);
    }
    guide.fillStyle(0xffecbd,1).fillRect(GALLERY_DOOR.x-1,127,3,3);
    guide.fillStyle(b.galleryUnlocked ? 0xffd58c : 0x95829d,1).fillRect(GALLERY_DOOR.x-3, GALLERY_DOOR.y-15,6,4);
    if (b.midnight.celebration) for (const x of [26,28,30,32,34]) {
      guide.fillStyle(0xffcd6b,.25).fillRect(x*TILE-7,4*TILE-7,14,14);
      guide.fillStyle(0xffefb5,1).fillRect(x*TILE-2,4*TILE-3,4,6);
    }

    // --- environment
    const now = new Date();
    const hour = (b.midnight.celebration || (b.midnight.nightfall && b.local.zone === "hill")) ? 0 : b.hourOverride ?? now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const { color, night } = lightAt(hour);
    this.light.setFillStyle(color);
    // Lantern flicker: each light has its own phase, so the lanterns never pulse in unison.
    for (const g of this.glows) g.setAlpha(night * (0.5 + 0.08 * Math.sin(time / 170 + g.x * 0.13 + g.y * 0.07)));
    const gs = b.coop?.garden.stage ?? 0;
    if (this.gardenTree && gs !== this.gardenStage) {
      this.gardenStage = gs;
      this.gardenTree.setTexture(`garden-${gs}`);
    }
    for (const f of this.fireflies) {
      f.p += dt;
      f.s.setPosition(f.ox + Math.sin(f.p * 0.7) * 10, f.oy + Math.cos(f.p * 0.9) * 7);
      f.s.setAlpha(night * (0.35 + 0.65 * Math.abs(Math.sin(f.p * 1.6))));
    }
    const view = this.cameras.main.worldView;
    for (const pt of this.petals) {
      pt.ph += dt;
      pt.s.y += pt.vy * dt;
      pt.s.x += Math.sin(pt.ph * 1.3) * 10 * dt + 6 * dt;
      pt.s.rotation += dt;
      pt.s.setVisible(!this.room);
      if (pt.s.y > view.bottom + 4 || pt.s.x > view.right + 8 || pt.s.y < view.top - 40) {
        pt.s.setPosition(view.left + Math.random() * view.width, view.top - 4 - Math.random() * 20);
      }
    }
  }
}

export function createGame(parent: HTMLElement, bridge: GameBridge): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#1d2342",
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
    scene: [WorldScene],
    disableContextMenu: true,
    input: { keyboard: true, touch: true },
    audio: { noAudio: true },
    callbacks: { preBoot: (g) => g.registry.set("bridge", bridge) },
  });
  return game;
}
