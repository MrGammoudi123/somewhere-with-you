/**
 * M018 living world. Purely visual: it reads the scene and the shared clock, never moves a player,
 * never writes anything. Anything both people can see is derived from server time, so their screens
 * agree without network traffic.
 */
import Phaser from "phaser";
import { graphics } from "@/m010/island/lite";
import { audio } from "@/game/audio";
import type { Avatar } from "@/game/avatar";
import type { Dir, GameBridge } from "@/game/bridge";
import { FRAME, FRAME_H } from "@/game/character";
import { hash2, MAP_W, TILE } from "@/game/map";
import { islandMap, ROOMS, type Room } from "@/game/rooms";
import { getPrefs } from "@/lib/prefs";
import { paintCard, paintGround, paintThings } from "./art";
import { m018 } from "./link";
import { Ambient } from "./sound";
import type { State } from "./state";
import { isWet, weatherAt, type Weather } from "./weather";

type Img = Phaser.GameObjects.Image;
/** The few private fields of the world scene this layer reads. */
export type World = Phaser.Scene & { me: Avatar; partner?: Avatar; room: Room | null; acting: unknown; night: number; burst(x: number, y: number, key: string, n: number): void };

type Bird = { s: Img; hx: number; hy: number; gone: number; vx: number; ph: number };
type Drop = { s: Img; land: number; v: number };
const FLOCKS = [[372, 446], [590, 318], [420, 534], [196, 196], [716, 204], [636, 388], [430, 118]];
const CAT_PATH = [[430, 352], [428, 462], [524, 464], [534, 354], [480, 340]];

export class LivingWorld {
  private owned = new Set<Phaser.GameObjects.GameObject>();
  private restoreLight: (() => void) | null = null;
  private own<T extends Phaser.GameObjects.GameObject>(o: T): T { this.owned.add(o); o.once("destroy", () => this.owned.delete(o)); return o; }
  private island: Img[] = [];
  private tufts: { s: Img; x: number; y: number; bent: number }[] = [];
  private clouds: Img[] = [];
  private mists: Img[] = [];
  private birds: Bird[] = [];
  private ducks: Img[] = [];
  private rabbits: Img[] = [];
  private cat: Img;
  private fish: Img;
  private fishAt = 0;
  private drops: Drop[] = [];
  private leaves: Img[] = [];
  private tint: Phaser.GameObjects.Rectangle;
  private brolly: Record<"me" | "mate" | "both", Img>;
  private picnic: { blanket: Img; basket: Img; food: Record<"host" | "guest", Img> };
  private picnicSeen: number | null = null;
  private cards: Img[] = [];
  private cardKey = "";
  private motes: { s: Img; x: number; y: number; ph: number; room: string }[] = [];
  private panes: { s: Img; x: number; y: number; ph: number; room: string }[] = [];
  private bulbs: Img[] = [];
  private steam = 0;
  private still = 0;
  private zs = 0;
  private stepAt = 0;
  private last = { x: 0, y: 0 };
  private fps = 60;
  private hud = 0;
  private sound = new Ambient();
  /** For tests and the HUD. */
  weather: { kind: Weather; strength: number } = { kind: "clear", strength: 1 };
  forced: Weather | null = null;

  constructor(private w: World, private b: GameBridge) {
    // Keep the approved amber light pool, but restore the original when M018 is suspended.
    const pool = (w as unknown as { lightmap?: { pools?: { warm?: HTMLCanvasElement } } }).lightmap?.pools?.warm?.getContext("2d");
    if (pool) {
      const original = pool.getImageData(0, 0, 64, 64);
      this.restoreLight = () => pool.putImageData(original, 0, 0);
      pool.save(); pool.globalCompositeOperation = "source-in"; pool.fillStyle = "rgb(255,164,116)"; pool.fillRect(0, 0, 64, 64); pool.restore();
    }
    paintGround(w);
    paintThings(w);
    const add = (key: string, x = 0, y = 0, depth = 0) => this.own(w.add.image(x, y, key).setDepth(depth).setVisible(false));
    const isle = (o: Img) => { this.island.push(o); return o; };
    isle(add("m18-ground", 0, 0, -8.5).setOrigin(0));

    const map = islandMap();
    for (let ty = 2; ty < 35; ty++) for (let tx = 1; tx < MAP_W - 1; tx++) {
      const k = map.ground[ty][tx];
      if (map.solid[ty][tx] || (k !== "grass" && k !== "flowers" && k !== "hill") || hash2(tx, ty, 1201) > 0.13) continue;
      const x = tx * TILE + 4 + hash2(tx, ty, 1202) * 8, y = ty * TILE + 8 + hash2(tx, ty, 1203) * 7;
      this.tufts.push({ s: add("m18-tuft0", x, y, y).setOrigin(0.5, 1), x, y, bent: 0 });
    }
    for (let i = 0; i < 5; i++) this.clouds.push(add("m18-cloud", 0, 0, 8900).setAlpha(0.13));
    for (let i = 0; i < 12; i++) this.mists.push(add("m18-mist", 0, 0, 8960));
    for (const [fx, fy] of FLOCKS) for (let i = 0; i < 3; i++) {
      const hx = fx + (i - 1) * 13 + hash2(fx, i, 5) * 6, hy = fy + hash2(fy, i, 6) * 14;
      this.birds.push({ s: add("m18-bird0", hx, hy, hy).setOrigin(0.5, 1), hx, hy, gone: 0, vx: i < 1 ? -1 : 1, ph: hash2(fx + i, fy, 7) * 9 });
    }
    for (let i = 0; i < 5; i++) this.ducks.push(add("m18-duck0", 0, 0, -8.2));
    for (const [x, y] of [[392, 150], [566, 116]]) this.rabbits.push(add("m18-rabbit0", x, y, y).setOrigin(0.5, 1));
    this.cat = add("m18-cat2", CAT_PATH[0][0], CAT_PATH[0][1], CAT_PATH[0][1]).setOrigin(0.5, 1);
    this.fish = add("m18-fish", 0, 0, -8.1);

    for (let i = 0; i < 130; i++) this.drops.push({ s: add("m18-drop", 0, 0, 9100), land: -1, v: 170 + (i % 5) * 18 });
    for (let i = 0; i < 16; i++) this.leaves.push(add("m18-leaf", 0, 0, 9050));
    this.tint = this.own(w.add.rectangle(0, 0, 10, 10, 0x6c7fb5).setOrigin(0).setDepth(8950).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false));
    this.brolly = { me: add("m18-brolly").setOrigin(0.5, 1), mate: add("m18-brolly").setOrigin(0.5, 1), both: add("m18-brolly2").setOrigin(0.5, 1) };
    this.picnic = {
      blanket: add("m18-blanket", 0, 0, -6), basket: add("m18-basket", 0, 0, 0).setOrigin(0.5, 1),
      food: { host: add("m18-food-cake", 0, 0, -5.9), guest: add("m18-food-dates", 0, 0, -5.9) },
    };

    // Rooms: dust in warm light, rain on the windows, string bulbs in the café.
    for (const [id, l, t, rw, rh, n] of [["cinema-in", 70, 50, 180, 130, 26], ["home-in", 180, 50, 80, 90, 10], ["cafe-in", 60, 50, 200, 100, 12], ["gallery", 40, 70, 250, 120, 20]] as const) {
      const r = ROOMS[id];
      for (let i = 0; i < n; i++) this.motes.push({ s: add("m18-mote", 0, 0, 8990), x: r.x + l + hash2(i, rw, 31) * rw, y: r.y + t + hash2(i, rh, 32) * rh, ph: i, room: id });
    }
    for (const [id, x, y, pw, ph] of [["home-in", 189, 10, 14, 26], ["home-in", 228, 10, 14, 26], ["cafe-in", 41, 12, 34, 22]] as const)
      for (let i = 0; i < 6; i++) this.panes.push({ s: add("m18-drop", 0, 0, -6.4).setAlpha(0.8), x: ROOMS[id].x + x + hash2(i, x, 41) * pw, y: ROOMS[id].y + y, ph: ph, room: id });
    for (let i = 0; i < 17; i++) this.bulbs.push(add("dot", ROOMS["cafe-in"].x + 22 + i * 16.3, 5 + Math.round(Math.sin((i % 4) / 3 * Math.PI) * 4), -6.3).setTint([0xffe27a, 0xffb86a, 0xfff2c0][i % 3]));
  }

  private shared(): State | null { return m018.get(this.b); }

  update(time: number, delta: number) {
    const w = this.w, room = w.room, dt = Math.min(0.05, delta / 1000), now = this.b.serverNow();
    const calm = getPrefs().calm, quality = graphics();
    this.fps += ((delta > 0 ? 1000 / delta : 60) - this.fps) * 0.02;
    // Automatic: a phone that struggles gets fewer particles, never a different world.
    const density = (quality === "Low" ? 0.3 : quality === "Balanced" ? 0.75 : 1) * (this.fps < 38 ? 0.55 : 1);
    const view = w.cameras.main.worldView, night = w.night;
    const seen = (x: number, y: number, m = 40) => x > view.left - m && x < view.right + m && y > view.top - m && y < view.bottom + m;
    this.weather = this.forced ? { kind: this.forced, strength: 1 } : weatherAt(now);
    // The letter always has a clear sky. (The celebration flags stay on for good, so they are not used.)
    if (this.b.finaleOpen) this.weather = { kind: "clear", strength: 1 };
    const { kind, strength } = this.weather, out = !room, wet = isWet(kind), windy = kind === "breeze" || kind === "rain";
    const me = w.me, mate = w.partner?.sprite.visible ? w.partner : undefined;

    for (const o of this.island) o.setVisible(out);

    /* grass: sways with the wind and gives way underfoot */
    for (const t of this.tufts) {
      const v = out && seen(t.x, t.y, 16);
      t.s.setVisible(v);
      if (!v) continue;
      if (Math.abs(me.x - t.x) < 8 && Math.abs(me.y - t.y) < 5) t.bent = time + 600;
      else if (mate && Math.abs(mate.x - t.x) < 8 && Math.abs(mate.y - t.y) < 5) t.bent = time + 600;
      const gust = !calm && Math.sin(now / (windy ? 330 : 900) - t.x / 46 - t.y / 90) > (windy ? 0.25 : 0.8);
      t.s.setTexture(t.bent > time ? "m18-tuft2" : gust ? "m18-tuft1" : "m18-tuft0");
    }

    /* cloud shadows drift over the island */
    this.clouds.forEach((c, i) => {
      const x = ((now / (windy ? 70 : 150) + i * 293) % 1300) - 170, y = 60 + ((i * 167) % 560);
      c.setVisible(out && !calm && quality !== "Low" && night < 0.5 && seen(x, y, 120)).setPosition(Math.round(x), y).setAlpha((wet ? 0.24 : 0.12) * (1 - night));
    });

    /* sky tint for wet or misty weather */
    const dim = out ? (kind === "rain" ? 0.55 : kind === "drizzle" ? 0.35 : kind === "mist" ? 0.18 : 0) * strength : 0;
    this.tint.setVisible(dim > 0.01).setPosition(view.x - 8, view.y - 8).setSize(view.width + 16, view.height + 16).setAlpha(dim);

    this.mists.forEach((m, i) => {
      const on = out && kind === "mist" && i < 12 * density;
      m.setVisible(on);
      if (on) m.setPosition(view.left + ((i * 97 + now / 90) % (view.width + 140)) - 70, view.top + ((i * 71) % view.height)).setAlpha(0.2 * strength * (0.7 + 0.3 * Math.sin(time / 1400 + i)));
    });

    /* rain: drops land, then splash or ripple on water */
    const count = out && wet && !calm ? Math.round((kind === "rain" ? 130 : 55) * density * strength) : 0;
    this.drops.forEach((d, i) => {
      if (i >= count) { d.s.setVisible(false); d.land = -1; return; }
      if (d.land < 0 || !d.s.visible) {
        d.land = view.top + Math.random() * view.height;
        d.s.setTexture("m18-drop").setAlpha(0.75).setVisible(true).setPosition(view.left + Math.random() * (view.width + 30), d.land - 30 - Math.random() * 130);
      } else if (d.s.texture.key === "m18-drop") {
        d.s.y += d.v * dt; d.s.x -= d.v * dt * 0.22;
        if (d.s.y >= d.land) {
          const water = islandMap().ground[Math.floor(d.s.y / TILE)]?.[Math.floor(d.s.x / TILE)] === "water";
          d.s.setTexture(water ? "m18-ripple" : "m18-splash").setScale(water ? 0.5 : 1);
        }
      } else {
        if (d.s.texture.key === "m18-ripple") d.s.setScale(d.s.scaleX + dt * 2);
        d.s.alpha -= dt * 3.2;
        if (d.s.alpha <= 0.05) { d.s.setScale(1); d.land = -1; }
      }
    });
    this.leaves.forEach((l, i) => {
      const on = out && !calm && windy && i < 16 * density;
      l.setVisible(on);
      if (on) { const x = view.right - ((now / (9 + (i % 3)) + i * 131) % (view.width + 60)) + 30, y = view.top + ((i * 53 + now / 40) % view.height) + Math.sin(now / 260 + i) * 6; l.setPosition(Math.round(x), Math.round(y)).setFlipY(Math.sin(now / 180 + i) > 0); }
    });

    /* birds: peck, then take off when somebody comes close */
    for (const bird of this.birds) {
      const day = out && night < 0.45 && !wet;
      if (bird.gone && time - bird.gone > 26_000 && !seen(bird.hx, bird.hy, 0)) { bird.gone = 0; bird.s.setPosition(bird.hx, bird.hy).setAlpha(1); }
      const near = [me, mate].some((a) => a && Math.hypot(a.x - bird.hx, a.y - bird.hy) < 34);
      if (!bird.gone && near && day) { bird.gone = time; if (seen(bird.hx, bird.hy)) this.sound.flutter(); }
      const t = bird.gone ? time - bird.gone : 0, v = day && t < 2600 && seen(bird.s.x, bird.s.y);
      bird.s.setVisible(v);
      if (!v) continue;
      if (!bird.gone) {
        const peck = Math.sin(now / 340 + bird.ph * 3) > 0.55;
        bird.s.setTexture(peck ? "m18-bird1" : "m18-bird0").setFlipX(Math.sin(now / 2900 + bird.ph) < 0).setDepth(bird.hy);
      } else {
        bird.s.x += bird.vx * 62 * dt; bird.s.y -= (30 + t / 30) * dt;
        bird.s.setTexture(`m18-bird${2 + (Math.floor(t / 90) % 2)}`).setFlipX(bird.vx < 0).setDepth(9060).setAlpha(Math.max(0, 1 - t / 2600));
      }
    }

    /* ducks on the river and the garden pond */
    this.ducks.forEach((d, i) => {
      const pond = i >= 3;
      const span = pond ? 40 : [240, 150, 70][i], base = pond ? [108, 118][i - 3] : [70, 560, 846][i];
      const phase = ((now / (pond ? 9000 : 26_000) + i * 0.37) % 2), k = phase < 1 ? phase : 2 - phase;
      const x = base + k * span, y = (pond ? [84, 106][i - 3] : [596, 612, 590][i]) + Math.round(Math.sin(now / 1100 + i * 2));
      d.setVisible(out && seen(x, y)).setPosition(Math.round(x), y).setFlipX(phase >= 1).setTexture(`m18-duck${Math.floor(now / 700 + i) % 2}`);
    });

    /* a fish jumps now and then */
    if (out && !calm && time > this.fishAt) {
      const x = Phaser.Math.Between(40, 920);
      if (Math.abs(x - 480) > 60 && seen(x, 604, 0)) {
        this.fish.setPosition(x, 606).setVisible(true).setAngle(-50);
        w.tweens.add({ targets: this.fish, x: x + 18, angle: 55, duration: 620, onComplete: () => this.fish.setVisible(false) });
        w.tweens.add({ targets: this.fish, y: 588, duration: 310, yoyo: true, ease: "Sine.easeOut" });
        this.fishAt = time + Phaser.Math.Between(5000, 11000);
      } else this.fishAt = time + 900;
    }

    this.rabbits.forEach((r, i) => {
      const dusk = night > 0.05 && night < 0.85 && !wet;
      const near = [me, mate].some((a) => a && Math.hypot(a.x - r.x, a.y - r.y) < 40);
      r.setVisible(out && dusk && !near && seen(r.x, r.y)).setTexture(`m18-rabbit${Math.sin(now / 420 + i * 3) > 0.86 ? 1 : 0}`).setFlipX(Math.sin(now / 5200 + i) < 0);
    });

    this.moveCat(now, dt, out, seen);
    this.people(time, delta, now, out && wet && strength > 0.2, night);
    this.drawPicnic(out);
    this.rooms(time, now, room, wet, calm);

    this.hud -= delta;
    if (this.hud <= 0) {
      this.hud = 500;
      const zone = this.b.local.zone;
      this.sound.set({ zone, night, weather: kind, strength, indoors: !!room, on: audio.sfxOn && !document.hidden });
    }
  }

  private moveCat(now: number, dt: number, out: boolean, seen: (x: number, y: number) => boolean) {
    const b = this.b, p = b.partner, cat = this.cat;
    const together = p?.online && p.pose === "sit" && b.local.pose === "sit" && !this.w.room && Math.hypot(p.x - b.local.x, p.y - b.local.y) < 42;
    // A routine on the plaza; when you two sit together, it comes to sleep beside you.
    const cycle = now / 14_000, i = Math.floor(cycle) % CAT_PATH.length, t = cycle - Math.floor(cycle);
    const a = CAT_PATH[i], z = CAT_PATH[(i + 1) % CAT_PATH.length];
    let tx = a[0], ty = a[1], rest = 2 + (i % 2);
    if (t > 0.62) { const k = (t - 0.62) / 0.38; tx = a[0] + (z[0] - a[0]) * k; ty = a[1] + (z[1] - a[1]) * k; }
    if (together) { tx = (p!.x + b.local.x) / 2; ty = Math.max(p!.y, b.local.y) + 9; rest = 3; }
    const dx = tx - cat.x, dy = ty - cat.y, d = Math.hypot(dx, dy);
    let frame = rest;
    if (d > 220) cat.setPosition(together ? tx + 90 : tx, ty);
    else if (d > 1.5) {
      const step = Math.min(d, 34 * dt);
      cat.x += (dx / d) * step; cat.y += (dy / d) * step;
      cat.setFlipX(dx < 0);
      frame = Math.floor(now / 170) % 2;
    }
    cat.setVisible(out && seen(cat.x, cat.y)).setTexture(`m18-cat${frame}`).setDepth(cat.y);
  }

  /** Small signs of life on the two people: glances, umbrellas, footprints, sleepiness. */
  private people(time: number, delta: number, now: number, raining: boolean, night: number) {
    const w = this.w, me = w.me, mate = w.partner?.sprite.visible ? w.partner : undefined;
    const local = this.b.local, remote = this.b.partner;
    const idle = (a: Avatar, moving: boolean, pose: string) => !moving && pose === "none" && !a.solo && !w.acting && a.sprite.visible && a.sprite.alpha > 0.9;
    const glance = (a: Avatar, other: Avatar | undefined, offset: number) => {
      const t = ((now / 1000 + offset) % 9 + 9) % 9;
      let dir: Dir | null = null;
      const dx = other ? other.x - a.x : 0, dist = other ? Math.hypot(dx, other.y - a.y) : 1e9;
      if (dist > 11 && dist < 90 && Math.abs(dx) > 8) { if (t < 3.2) dir = dx < 0 ? "left" : "right"; }
      else if (dist >= 90) { if (t > 6.4 && t < 7.3) dir = "left"; else if (t > 7.3 && t < 8.2) dir = "right"; }
      if (dir && a.dir !== "up") a.sprite.setFrame(FRAME[`${dir}-idle0`] ?? 0);
    };
    if (idle(me, local.moving, local.pose)) glance(me, mate, this.b.me.role === "host" ? 0 : 4.5);
    if (mate && remote && idle(mate, remote.moving, remote.pose)) glance(mate, me, this.b.me.role === "host" ? 4.5 : 0);

    // Rain: an umbrella each, or one shared when you stand close.
    const can = (a: Avatar, pose: string) => raining && a.sprite.visible && !w.acting && (pose === "none" || pose === "sit");
    const mine = can(me, local.pose), theirs = !!mate && can(mate, remote?.pose ?? "none");
    const shared = mine && theirs && Math.hypot(me.x - mate!.x, me.y - mate!.y) < 24;
    const top = (a: Avatar, pose: string) => Math.round(a.sprite.y) - FRAME_H + (pose === "sit" ? 2 : 0);
    const put = (s: Img, x: number, y: number, depth: number) => s.setVisible(true).setPosition(Math.round(x), y + 13).setDepth(depth);
    this.brolly.me.setVisible(false); this.brolly.mate.setVisible(false); this.brolly.both.setVisible(false);
    if (shared) {
      put(this.brolly.both, (me.x + mate!.x) / 2, Math.min(top(me, local.pose), top(mate!, remote!.pose)), Math.max(me.y, mate!.y) + 12);
      me.label.y -= 9; mate!.label.y -= 9;
    } else {
      if (mine) { put(this.brolly.me, me.x, top(me, local.pose), me.sprite.depth + 0.6); me.label.y -= 8; }
      if (theirs) { put(this.brolly.mate, mate!.x, top(mate!, remote!.pose), mate!.sprite.depth + 0.6); mate!.label.y -= 8; }
    }

    // Footprints in the sand.
    const moved = Math.hypot(me.x - this.last.x, me.y - this.last.y);
    this.still = moved > 0.2 ? 0 : this.still + delta;
    this.last = { x: me.x, y: me.y };
    if (local.moving && time > this.stepAt && !w.room) {
      this.stepAt = time + 210;
      if (islandMap().ground[Math.floor(me.y / TILE)]?.[Math.floor(me.x / TILE)] === "sand") {
        const s = this.own(w.add.image(Math.round(me.x + (Math.floor(time / 210) % 2 ? 2 : -2)), Math.round(me.y - 1), "m18-print").setDepth(-8.3));
        w.tweens.add({ targets: s, alpha: 0, delay: 3500, duration: 3000, onComplete: () => s.destroy() });
      }
    }
    // Late and quiet: a little sleepy.
    if (night > 0.8 && this.still > 45_000 && time > this.zs && me.sprite.visible) {
      this.zs = time + 1600;
      const s = this.own(w.add.image(me.x + 7, me.y - 24, "m18-z").setDepth(9700));
      w.tweens.add({ targets: s, x: s.x + 6, y: s.y - 14, alpha: 0, duration: 1500, onComplete: () => s.destroy() });
    }
  }

  private drawPicnic(out: boolean) {
    const p = this.shared()?.picnic, show = out && !!p, x = p?.x ?? 0, y = p?.y ?? 0;
    this.picnic.blanket.setVisible(show).setPosition(x, y - 3);
    this.picnic.basket.setVisible(show).setPosition(x + 20, y - 4).setDepth(y - 4);
    for (const role of ["host", "guest"] as const) {
      const food = p?.food[role], s = this.picnic.food[role];
      s.setVisible(show && !!food);
      if (food) s.setTexture(`m18-food-${food}`).setPosition(x + (role === "host" ? -7 : 7), y + 4);
    }
    const shared = p?.shared ?? null;
    if (shared && this.picnicSeen !== shared) {
      if (show && this.b.serverNow() - shared < 15_000) { this.w.burst(x, y - 14, "heart", 9); audio.play("done"); }
      this.picnicSeen = shared;
    }
  }

  private rooms(time: number, now: number, room: Room | null, wet: boolean, calm: boolean) {
    const id = room?.id;
    for (const m of this.motes) {
      const on = m.room === id && !calm;
      m.s.setVisible(on);
      if (on) m.s.setPosition(Math.round(m.x + Math.sin(time / 2600 + m.ph) * 9), Math.round(m.y + Math.cos(time / 3400 + m.ph * 2) * 7)).setAlpha(0.25 + 0.4 * Math.max(0, Math.sin(time / 900 + m.ph)));
    }
    this.panes.forEach((p, i) => {
      const on = p.room === id && wet;
      p.s.setVisible(on);
      if (on) p.s.setPosition(Math.round(p.x), Math.round(p.y + ((now / 40 + i * 13) % (p.ph - 7)) + 3));
    });
    this.bulbs.forEach((s, i) => s.setVisible(id === "cafe-in").setAlpha(calm ? 0.9 : 0.75 + 0.25 * Math.sin(time / 500 + i)));
    if (id === "cafe-in" && !calm && time > this.steam) {
      this.steam = time + 700;
      const s = this.own(this.w.add.image(ROOMS["cafe-in"].x + 84, 134, "puff").setDepth(160).setAlpha(0.4).setScale(0.35));
      this.w.tweens.add({ targets: s, y: s.y - 14, x: s.x + 3, alpha: 0, scale: 0.8, duration: 2000, onComplete: () => s.destroy() });
    }
    // Postcards you finished together hang on the wall at home.
    const wall = this.shared()?.wall.slice(-2) ?? [], key = wall.map((c) => c.at).join();
    if (key !== this.cardKey) {
      this.cardKey = key;
      for (const c of this.cards) c.destroy();
      this.cards = wall.map((c, i) => {
        paintCard(this.w, `m18-wall${i}`, c.cells);
        return this.own(this.w.add.image(ROOMS["home-in"].x + 88, 6 + i * 22, `m18-wall${i}`).setOrigin(0).setDepth(-6.2));
      });
    }
    for (const c of this.cards) c.setVisible(id === "home-in");
  }

  destroy() { this.restoreLight?.(); this.restoreLight = null; this.sound.close(); for (const o of [...this.owned]) { this.w.tweens.killTweensOf(o); o.destroy(); } this.owned.clear(); }
}
