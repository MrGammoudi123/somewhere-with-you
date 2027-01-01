/**
 * The third player inside the existing WorldScene: same camera, maps, movement, collisions and sounds.
 * No second world. This layer only draws her (and, on her screen, the two adults) where the server says.
 */
import type Phaser from "phaser";
import { audio } from "@/game/audio";
import { Avatar, FONT } from "@/game/avatar";
import { EMOJI, type Dir, type GameBridge } from "@/game/bridge";
import { makeCharacterSheet } from "@/game/character";
import type { Solo } from "@/game/choreography";
import { Trail } from "@/game/interp";
import { roomAt } from "@/game/rooms";
import { CHAPTER_PRESENT } from "./chapter";
import { loadKid, type KidArt, type Walker } from "./kid-api";
import { BESIDE, type Active, type Adult, type AdultView, type FamilyKind } from "./shared";

/** The parts of the existing scene this layer works with. */
type Scene = Phaser.Scene & {
  me: Avatar; partner?: Avatar; room: { id: string } | null; dir: Dir;
  keys: Record<string, Phaser.Input.Keyboard.Key>;
  express(av: Avatar, time: number, busy: boolean, sit: boolean, dir: Dir, near: Avatar | undefined, role: Adult): Parameters<Avatar["render"]>[6];
  burst(x: number, y: number, key: string, n: number): void;
};
type Other = { av: Avatar; key: string; trail: Trail; seen: unknown; emoteAt: number };

const facing = (from: { x: number; y: number }, to: { x: number; y: number }): Dir =>
  Math.abs(to.x - from.x) > Math.abs(to.y - from.y) ? (to.x > from.x ? "right" : "left") : to.y > from.y ? "down" : "up";
const color = (hex: string) => parseInt(hex.slice(1), 16);
const TOUCHING: readonly FamilyKind[] = ["hug", "hands", "piggyback", "five"];
/** The adults answer with their own existing animations. */
const ADULT_SOLO: Partial<Record<FamilyKind, Solo>> = { play: "laugh", five: "sparkle" };

class FamilyStage {
  private kid: KidArt | null = null;
  private wanted = 0;
  private sprite?: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Ellipse;
  private label: Phaser.GameObjects.Text;
  private arm: Phaser.GameObjects.Graphics;
  private at = { x: 0, y: 0, dir: "down" as Dir };
  private offset = { x: 0, y: 0 };
  private drawn = false;
  private trail = new Trail();
  private trailed: unknown = null;
  private auto: ReturnType<KidArt["life"]> | null = null;
  private others = new Map<Adult, Other>();
  private actId = "";
  private emoteAt = 0;
  private gestureAt = 0;
  private gesture: { kind: string; until: number } | null = null;
  private push = 0;

  constructor(private scene: Scene, private b: GameBridge) {
    this.shadow = scene.add.ellipse(0, 0, 11, 4, 0x211937, 0.36).setVisible(false);
    this.label = scene.add.text(0, 0, "", { fontFamily: FONT, fontSize: "10px", color: "#e6fff0", stroke: "#1b1534", strokeThickness: 2 })
      .setOrigin(0.5, 1).setResolution(5).setDepth(9500).setVisible(false);
    this.arm = scene.add.graphics();
    this.emoteAt = b.serverNow();
    // For the isolated multi-device check (?probe): positions this screen may already see.
    if (["localhost", "127.0.0.1"].includes(window.location.hostname) && new URLSearchParams(window.location.search).has("probe")) {
      (window as Window & { __swyFamily?: () => unknown }).__swyFamily = () => ({
        child: this.drawn ? { x: this.at.x, y: this.at.y, visible: !!this.sprite?.visible, auto: !!this.auto } : null,
        me: { x: scene.me.x, y: scene.me.y, visible: scene.me.sprite.visible },
        others: [...this.others].filter(([, o]) => o.av.sprite.visible).map(([role, o]) => ({ role, x: o.av.x, y: o.av.y })),
        view: b.family.view,
        protectedSample: b.family.protectedSample,
        protectedPresent: CHAPTER_PRESENT,
      });
    }
  }

  private adultAvatar(role: Adult): Avatar | undefined {
    if (this.b.child) return this.others.get(role)?.av;
    return role === this.b.me.role ? this.scene.me : this.scene.partner;
  }

  /** Runs before the scene moves anybody: a held child goes where her adult goes. */
  before(delta: number) {
    const act = this.b.family.view?.act;
    if (!this.b.child || !act) { this.push = 0; return; }
    const adult = this.b.family.view?.adults?.find((a) => a.role === act.adult);
    if (!adult?.online) return;
    const k = this.scene.keys, typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName ?? "");
    const pressing = !this.b.uiOpen && !typing && (!!this.b.joystick.x || !!this.b.joystick.y || ["left", "right", "up", "down", "w", "a", "s", "d"].some((n) => k[n]?.isDown));
    // A fresh, deliberate push lets go: she is never stuck in somebody's arms.
    this.push = pressing ? this.push + Math.min(delta, 50) : 0;
    if (this.push > 220) { this.push = -1000; void this.b.family.send({ type: "stop" }); }
    const shown = this.others.get(act.adult)?.av, p = shown?.sprite.visible ? shown : adult;
    const side = (this.scene.me.x < p.x ? -1 : 1) * BESIDE[act.kind];
    const to = { x: p.x + side, y: p.y };
    if (roomAt(to)?.id !== this.scene.room?.id) this.b.scene?.teleport(to.x, to.y, adult.dir);
    else { this.scene.me.x = to.x; this.scene.me.y = to.y; this.scene.dir = act.kind === "hands" || act.kind === "piggyback" ? adult.dir : facing(to, p); }
  }

  after(time: number, delta: number) {
    const b = this.b, view = b.family.view, s = this.scene, dt = Math.min(delta, 50) / 1000;
    this.arm.clear();
    if (b.child) { s.me.sprite.setVisible(false); s.me.shadow.setVisible(false); s.me.label.setVisible(false); }
    if (!view?.released || (CHAPTER_PRESENT && !b.child)) return this.hide();
    if (!this.kid) {
      if (time > this.wanted) { this.wanted = time + 2000; void loadKid().then((k) => { this.kid = k; }); }
      if (b.child) this.adults(view.adults ?? [], time, dt);
      return;
    }
    if (b.child) this.adults(view.adults ?? [], time, dt);
    const now = b.serverNow(), c = view.child, act = view.act;
    const moved = (x: number, y: number) => Math.hypot(x - this.at.x, y - this.at.y) > 0.05;
    let moving = false, sit = false, lifeFrame: string | null = null, online = true, name = c?.name ?? "";

    if (b.child) {
      const before = { ...this.at };
      this.at = { x: s.me.x + s.me.ox, y: s.me.y + s.me.oy, dir: s.dir };
      moving = b.local.moving || (this.drawn && Math.hypot(this.at.x - before.x, this.at.y - before.y) > 0.15);
      sit = b.local.pose === "sit";
      name = b.me.name;
    } else {
      if (!c || performance.now() - b.family.drivenAt < 500) return this.hide();
      online = c.online;
      if (online) {
        if (this.auto) {
          // She takes over from wherever the autonomous child was: ease across, never jump.
          this.auto = null; this.trail.clear(); this.trailed = null;
          this.offset = Math.hypot(this.at.x - c.x, this.at.y - c.y) < 90 ? { x: this.at.x - c.x, y: this.at.y - c.y } : { x: 0, y: 0 };
        }
        if (c !== this.trailed) { this.trailed = c; this.trail.push(c.x, c.y, performance.now()); }
        const p = this.trail.at(performance.now()) ?? c, k = Math.pow(0.002, dt);
        this.offset.x *= k; this.offset.y *= k;
        const x = p.x + this.offset.x, y = p.y + this.offset.y;
        moving = c.moving || (this.drawn && moved(x, y));
        this.at = { x, y, dir: c.dir };
        sit = c.pose === "sit";
      } else {
        // Offline: the autonomous behaviour carries on. With the chapter restored its companion does this instead.
        if (CHAPTER_PRESENT) return this.hide();
        this.auto ??= this.kid.life(this.drawn ? this.at : { x: c.x, y: c.y });
        const adult: Walker = { x: s.me.x, y: s.me.y, dir: s.dir, moving: b.local.moving, pose: b.local.pose };
        const step = this.auto(adult, b.me.role, delta);
        moving = moved(step.x, step.y);
        this.at = { x: step.x, y: step.y, dir: step.dir };
        lifeFrame = step.frame;
      }
    }
    this.drawn = true;

    // --- family moments
    const holder = act && online ? this.adultAvatar(act.adult) : undefined;
    const held = holder?.sprite.visible ? holder : undefined;
    let { x, y } = this.at, dir = this.at.dir, lift = 0, depth = y;
    if (act && act.id !== this.actId) this.begin(act, held);
    this.actId = act?.id ?? "";
    if (act && held) {
      if (act.kind === "piggyback") {
        // On his back: peeking over a shoulder from the front, riding in front of the view from behind.
        dir = held.dir;
        x = held.x + (dir === "left" ? 5 : dir === "right" ? -5 : 0); y = held.y; moving = false;
        lift = dir === "down" ? 12 : dir === "up" ? 5 : 8;
        depth = held.y + (dir === "up" ? 1 : -0.6);
      } else {
        x = held.x + (x < held.x ? -1 : 1) * BESIDE[act.kind]; y = held.y;
        if (act.kind === "hands") { moving = moving || !!(b.child ? view.adults?.find((a) => a.role === act.adult)?.moving : b.local.moving); }
        if (act.kind !== "hands" || !moving) dir = facing({ x, y }, held);
        depth = y + 0.6;
        if (act.adult === b.me.role && !b.child && !b.local.moving && act.kind !== "hands") s.dir = facing(held, { x, y });
      }
    }

    // --- her own gestures and the ones that arrive
    const own = b.child ? b.family.gesture : c?.emote && online ? { kind: c.emote, at: c.emoteAt } : null;
    if (own && own.at > (b.child ? this.gestureAt : this.emoteAt)) {
      if (b.child) this.gestureAt = own.at; else this.emoteAt = own.at;
      this.gesture = { kind: own.kind, until: time + 2600 };
      this.pop(x, y - 30, own.kind);
    }
    if (this.gesture && (time > this.gesture.until || moving)) this.gesture = null;

    const t = act ? now - act.at : 0, f = (a: string) => this.kid!.frame(a, time);
    let frame: string;
    if (act && held) {
      frame = act.kind === "hug" ? f("Hug") : act.kind === "five" ? (t < 900 ? "reach" : "happy") : act.kind === "play" ? (t % 2600 < 1300 ? "shy" : f("Jump")) : act.kind === "piggyback" ? "carried" : moving ? f("Walk") : "stand";
    } else if (this.gesture) {
      const g = this.gesture.kind;
      frame = g === "wave" ? f("Wave") : g === "laugh" ? f("Laugh") : g === "sparkle" ? f("Jump") : g === "sleepy" ? "squint" : g === "shy" || g === "heart" ? "shy" : "happy";
    } else if (sit) frame = "sit";
    else frame = moving ? f("Walk") : lifeFrame && !lifeFrame.startsWith("walk") && !lifeFrame.startsWith("run") ? lifeFrame : f("Idle");

    const looks = c?.looks;
    if (!looks || roomAt({ x, y })?.id !== s.room?.id) return this.hide(true);
    const tex = this.kid.texture(s, looks, frame, dir, now);
    this.sprite ??= s.add.image(x, y, tex.key).setOrigin(0.5, 1);
    this.sprite.setTexture(tex.key).setFlipX(tex.flip).setPosition(Math.round(x), Math.round(y - lift)).setDepth(depth).setVisible(true);
    if (s.room?.id === "vista") this.sprite.setTint(0xb9bdf2); else this.sprite.clearTint();
    this.shadow.setPosition(x, y).setDepth(y - 1).setVisible(!lift);
    // Close to an adult the two names would collide: hers moves under her feet.
    const crowded = [this.adultAvatar("host"), this.adultAvatar("guest")].some((a) => a?.sprite.visible && Math.abs(a.x - x) < 24 && Math.abs(a.y - y) < 12);
    this.label.setText(name).setPosition(Math.round(x), Math.round(crowded ? y + 10 : y - 27)).setVisible(!lift);
    if (act && held && TOUCHING.includes(act.kind) && !(act.kind === "five" && t > 1200)) this.contact(act, held, x, y - lift, looks[act.adult]);
  }

  private begin(act: Active, adult?: Avatar) {
    if (this.b.serverNow() - act.at > 2500) return; // joined late: show the pose, do not replay the sound
    audio.play(act.kind === "play" ? "giggle" : act.kind === "five" ? "pop" : "heart");
    if (!adult) return;
    if (act.kind !== "five") this.scene.burst((adult.x + this.at.x) / 2, Math.min(adult.y, this.at.y) - 24, act.kind === "play" ? "sparkle" : "heart", 4);
    const solo = ADULT_SOLO[act.kind];
    if (solo) adult.solo = { kind: solo, at: this.scene.time.now, heard: -1, step: -1, rig: null };
  }

  private pop(x: number, y: number, emote: string) {
    const t = this.scene.add.text(x, y, EMOJI[emote] ?? "✨", { fontSize: "11px" }).setOrigin(0.5, 1).setDepth(9700).setResolution(4);
    this.scene.tweens.add({ targets: t, y: y - 14, alpha: 0, delay: 700, duration: 1400, onComplete: () => t.destroy() });
    audio.play("pop");
  }

  /** The same drawn arm the approved living moments use: sleeve in the adult's outfit, then a hand. */
  private contact(act: Active, a: Avatar, x: number, y: number, look: { outfit: string; skin: string }) {
    const s = x > a.x ? 1 : -1, high = act.kind === "piggyback" ? 9 : act.kind === "hands" ? 7 : act.kind === "five" ? 15 : 10;
    const ax = Math.round(a.x + 5 * s), ay = Math.round(a.y - high);
    const ex = Math.round(act.kind === "piggyback" ? a.x - 6 * s : x - 4 * s), ey = Math.round(act.kind === "piggyback" ? a.y - 9 : y - (act.kind === "hands" ? 7 : act.kind === "five" ? 14 : 11));
    this.arm.setDepth(Math.max(a.y, y) + 1);
    const n = Math.max(1, Math.abs(ax - ex), Math.abs(ay - ey));
    for (let i = 0; i <= n; i++) this.arm.fillStyle(color(i < n * 0.63 ? look.outfit : look.skin)).fillRect(Math.round(ax + ((ex - ax) * i) / n) - 1, Math.round(ay + ((ey - ay) * i) / n) - 1, 3, 3);
  }

  /** Her screen: the two adults, drawn with their own avatars and animations. */
  private adults(list: AdultView[], time: number, dt: number) {
    const s = this.scene, b = this.b;
    for (const a of list) {
      let o = this.others.get(a.role);
      const key = JSON.stringify([a.name, a.appearance]);
      if (!o || o.key !== key) {
        o?.av.sprite.destroy(); o?.av.shadow.destroy(); o?.av.label.destroy();
        const tex = `char-family-${a.role}`;
        makeCharacterSheet(s, tex, a.appearance);
        s.textures.get(tex).setFilter(1);
        o = { av: new Avatar(s, tex, a.name, a.x, a.y, false, a.appearance), key, trail: new Trail(), seen: null, emoteAt: a.emoteAt };
        this.others.set(a.role, o);
      }
      const av = o.av, shown = a.online && roomAt(a)?.id === s.room?.id;
      if (a !== o.seen) { o.seen = a; if (a.online) o.trail.push(a.x, a.y, performance.now()); }
      if (!shown) { av.setShown(false); continue; }
      const appeared = !av.sprite.visible, d = Math.hypot(a.x - av.x, a.y - av.y);
      let walking = false;
      if (appeared || d > 140 || a.pose === "sit") { av.x = a.x; av.y = a.y; o.trail.clear(); o.trail.push(a.x, a.y, performance.now()); }
      else {
        const at = o.trail.at(performance.now()) ?? { ...a, moving: false }, k = 1 - Math.pow(0.000001, dt);
        av.x += (at.x - av.x) * k; av.y += (at.y - av.y) * k; walking = at.moving;
      }
      av.setShown(true);
      const moving = a.pose !== "sit" && (a.moving || walking);
      const act = b.family.view?.act;
      const dir = act?.adult === a.role && !moving && act.kind !== "hands" && act.kind !== "piggyback" ? facing(a, s.me) : a.dir;
      if (a.emote && a.emoteAt > o.emoteAt) {
        o.emoteAt = a.emoteAt;
        this.pop(av.x, av.y - 30, a.emote);
        if (a.emote !== "popcorn") av.solo = { kind: a.emote as Solo, at: time, heard: -1, step: -1, rig: null };
      }
      av.render(av.frameFor(a.pose, dir, moving, b.serverNow()), a.pose, dir, time, dt, true, s.express(av, time, moving, a.pose === "sit", dir, undefined, a.role));
    }
  }

  private hide(keep = false) {
    this.sprite?.setVisible(false); this.shadow.setVisible(false); this.label.setVisible(false);
    if (!keep) { this.drawn = false; this.auto = null; }
  }
}

export function attachM020(game: Phaser.Game) {
  if (typeof window === "undefined") return;
  let scene: Scene | null = null, stage: FamilyStage | null = null, failed = false;
  const run = (fn: () => void) => { try { fn(); } catch (e) { console.warn("[m020] switched off", e); failed = true; off(); } };
  const before = (_t: number, delta: number) => run(() => stage?.before(delta));
  const after = (time: number, delta: number) => run(() => stage?.after(time, delta));
  function off() { scene?.events.off("preupdate", before); scene?.events.off("postupdate", after); }
  const start = () => {
    const world = game.scene.getScene("world") as Scene | null, bridge = game.registry.get("bridge") as GameBridge | undefined;
    if (failed || !world || !bridge || !world.sys.isActive() || !world.me) return;
    game.events.off("step", start);
    scene = world;
    run(() => { stage = new FamilyStage(world, bridge); });
    world.events.on("preupdate", before);
    world.events.on("postupdate", after);
  };
  game.events.on("step", start);
  game.events.once("destroy", () => { game.events.off("step", start); off(); });
}
