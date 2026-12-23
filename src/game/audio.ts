/**
 * Original sound, synthesized with Web Audio: no files, no licences, no downloads.
 * Music and ambience are opt-in; effects are short and quiet. Preferences stay on the device.
 */
export type Sfx = "step" | "tap" | "done" | "pop" | "heart" | "water" | "door" | "bell" | "boom" | "star" | "sit" | "page" | "hiss";
export type Ambience = "none" | "sea" | "fire" | "night";

const store = (k: string, v?: string) => {
  try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private mode */ }
  return null;
};
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
/** Slow four-bar loop: Dm9 – Bbmaj7 – Fmaj7 – C6. */
const CHORDS = [[50, 57, 60, 64, 65], [46, 53, 57, 62, 65], [41, 53, 57, 60, 64], [48, 52, 55, 60, 69]];
const SCALE = [62, 64, 65, 67, 69, 72, 74, 76, 77];

class Audio {
  music = false;
  sfxOn = true;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private musicBus!: GainNode;
  private ambBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private beat = 0;
  private amb: Ambience = "none";
  private ambStop: (() => void) | null = null;
  private ducked = false;

  load() {
    this.music = store("swy-music") === "1";
    this.sfxOn = store("swy-sfx") !== "0";
  }

  /** Must be called from a user gesture at least once; browsers keep audio locked until then. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor = window.AudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const c = this.ctx;
      this.out = c.createGain(); this.out.gain.value = 0.6; this.out.connect(c.destination);
      this.musicBus = c.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.out);
      this.ambBus = c.createGain(); this.ambBus.gain.value = 0; this.ambBus.connect(this.out);
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (this.music) this.startMusic();
  }
  dispose() {
    this.stopMusic(); this.ambStop?.(); this.ambStop = null; this.amb = "none";
    void this.ctx?.close(); this.ctx = null;
  }
  /** Keeps the island's music out of the way of a film. */
  duck(on: boolean) {
    if (on === this.ducked) return;
    this.ducked = on;
    if (this.ctx && this.timer) this.musicBus.gain.setTargetAtTime(on ? 0 : 0.5, this.ctx.currentTime, 0.5);
  }
  setMusic(on: boolean) { this.music = on; store("swy-music", on ? "1" : "0"); this.unlock(); if (on) this.startMusic(); else this.stopMusic(); }
  setSfx(on: boolean) { this.sfxOn = on; store("swy-sfx", on ? "1" : "0"); if (on) { this.unlock(); this.play("pop"); } }

  private tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType, bus: AudioNode, slide = 0) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(bus); o.start(at); o.stop(at + dur + 0.03);
  }
  private hiss(at: number, dur: number, gain: number, freq: number, q = 1, type: BiquadFilterType = "bandpass") {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(this.out); s.start(at, Math.random()); s.stop(at + dur + 0.03);
  }

  play(k: Sfx) {
    if (!this.sfxOn || !this.ctx || this.ctx.state !== "running") return;
    const t = this.ctx.currentTime + 0.005, o = this.out;
    switch (k) {
      case "step": this.hiss(t, 0.05, 0.035, 700 + Math.random() * 500, 1.2); break;
      case "tap": this.tone(420 + Math.random() * 80, t, 0.07, 0.1, "triangle", o); this.hiss(t, 0.04, 0.05, 1800); break;
      case "done": [72, 76, 79].forEach((n, i) => this.tone(midi(n), t + i * 0.08, 0.28, 0.11, "triangle", o)); break;
      case "pop": this.tone(520, t, 0.09, 0.09, "sine", o, 1.6); break;
      case "heart": [76, 81].forEach((n, i) => this.tone(midi(n), t + i * 0.12, 0.35, 0.09, "sine", o)); break;
      case "water": for (let i = 0; i < 5; i++) this.tone(700 + Math.random() * 700, t + i * 0.07, 0.09, 0.05, "sine", o, 1.5); this.hiss(t, 0.45, 0.05, 2400, 0.7); break;
      case "door": this.tone(150, t, 0.16, 0.12, "triangle", o, 0.7); this.hiss(t + 0.05, 0.16, 0.06, 420); break;
      case "bell": [81, 88, 93].forEach((n, i) => this.tone(midi(n), t + i * 0.02, 1.6, 0.06 / (i + 1), "sine", o)); break;
      case "boom": this.tone(110, t, 0.5, 0.2, "sine", o, 0.35); this.hiss(t, 0.9, 0.1, 900, 0.4, "lowpass"); this.hiss(t + 0.12, 0.7, 0.03, 5200, 0.8); break;
      case "star": [88, 86, 83, 81].forEach((n, i) => this.tone(midi(n), t + i * 0.07, 0.5, 0.035, "sine", o)); break;
      case "sit": this.hiss(t, 0.14, 0.05, 380); break;
      case "page": this.hiss(t, 0.18, 0.06, 3200, 0.8); break;
      case "hiss": this.hiss(t, 0.7, 0.06, 4200, 0.6); break;
    }
  }

  private startMusic() {
    if (this.timer || !this.ctx) return;
    this.next = this.ctx.currentTime + 0.1;
    this.musicBus.gain.cancelScheduledValues(0); this.musicBus.gain.setTargetAtTime(this.ducked ? 0 : 0.5, this.ctx.currentTime, 1.2);
    this.timer = setInterval(() => this.schedule(), 250);
  }
  private stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx) this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
  }
  private schedule() {
    const c = this.ctx!;
    if (c.state !== "running") { this.next = c.currentTime + 0.1; return; }
    if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.1; // tab was asleep
    while (this.next < c.currentTime + 0.9) {
      const B = 0.46, bar = Math.floor(this.beat / 8) % CHORDS.length, i = this.beat % 8, ch = CHORDS[bar];
      if (i === 0) { ch.slice(1).forEach((n) => this.tone(midi(n), this.next, B * 8.4, 0.028, "triangle", this.musicBus)); this.tone(midi(ch[0]), this.next, B * 5, 0.09, "sine", this.musicBus); }
      if ([0, 3, 5, 6].includes(i)) this.tone(midi(ch[1 + ((this.beat * 3) % 4)] + 12), this.next, 1.1, 0.035, "sine", this.musicBus);
      if (Math.random() < (i % 2 ? 0.2 : 0.38)) this.tone(midi(SCALE[Math.floor(Math.random() * SCALE.length)] + 12), this.next + (Math.random() * 0.02), 1.5, 0.026, "triangle", this.musicBus);
      this.next += B; this.beat++;
    }
  }

  /** Follows the player: waves by the water, embers at home, a soft night breeze elsewhere. */
  ambience(a: Ambience) {
    const want: Ambience = this.music ? a : "none";
    if (want === this.amb || !this.ctx || this.ctx.state !== "running") return;
    this.amb = want; this.ambStop?.(); this.ambStop = null;
    if (want === "none") return;
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = "lowpass"; f.frequency.value = want === "sea" ? 620 : want === "fire" ? 1500 : 300;
    const level = want === "sea" ? 0.075 : want === "fire" ? 0.02 : 0.035;
    g.gain.value = 0; g.gain.setTargetAtTime(level, c.currentTime, 1.5); lfo.frequency.value = want === "sea" ? 0.13 : 0.07; depth.gain.value = level * 0.7;
    lfo.connect(depth).connect(g.gain); s.connect(f).connect(g).connect(this.ambBus); this.ambBus.gain.setTargetAtTime(1, c.currentTime, 0.5); s.start(); lfo.start();
    const crackle = want === "fire" ? setInterval(() => { if (Math.random() < 0.55 && c.state === "running") this.hiss(c.currentTime, 0.03, 0.03, 1600 + Math.random() * 2600, 3); }, 260) : null;
    this.ambStop = () => { if (crackle) clearInterval(crackle); g.gain.setTargetAtTime(0, c.currentTime, 0.4); s.stop(c.currentTime + 2); lfo.stop(c.currentTime + 2); };
  }
}
export const audio = new Audio();
