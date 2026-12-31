/**
 * M018 ambience, synthesised live with WebAudio: no files, no downloads, no licences. It follows the
 * existing effects mute, and starts only after the player has touched the screen.
 */
import type { Weather } from "./weather";

type Mix = { zone: string; night: number; weather: Weather; strength: number; indoors: boolean; on: boolean };

export class Ambient {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private layers: Record<"rain" | "wind" | "water" | "fire", GainNode> | null = null;
  private next = 0;
  private unlocked = false;
  private unlock = () => { this.unlocked = true; void this.ctx?.resume(); };

  constructor() {
    window.addEventListener("pointerdown", this.unlock);
    window.addEventListener("keydown", this.unlock);
  }

  private build() {
    const ctx = new AudioContext(), out = ctx.createGain();
    out.gain.value = 0.5; out.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0, last = 0; i < data.length; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; data[i] = last; }
    const layer = (type: BiquadFilterType, freq: number, swell = 0) => {
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain(), pre = ctx.createGain();
      src.buffer = noise; src.loop = true; filter.type = type; filter.frequency.value = freq; gain.gain.value = 0;
      if (swell) { const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = swell; depth.gain.value = 0.55; lfo.connect(depth).connect(pre.gain); lfo.start(); }
      src.connect(filter).connect(pre).connect(gain).connect(out); src.start(0, Math.random());
      return gain;
    };
    this.ctx = ctx; this.out = out;
    this.layers = { rain: layer("highpass", 1400), wind: layer("lowpass", 340, 0.13), water: layer("bandpass", 620, 0.21), fire: layer("bandpass", 2100, 7.3) };
  }

  private tone(freq: number, to: number, at: number, len: number, vol: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.out!); o.start(at); o.stop(at + len + 0.02);
  }

  set(m: Mix) {
    if (!this.unlocked) return;
    if (!m.on) { if (this.ctx?.state === "running") void this.ctx.suspend(); return; }
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    if (ctx.state !== "running") { void ctx.resume(); return; }
    const t = ctx.currentTime, to = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, t, 1.2);
    const wet = (m.weather === "rain" ? 1 : m.weather === "drizzle" ? 0.45 : 0) * m.strength;
    to(this.layers!.rain, wet * (m.indoors ? 0.02 : 0.075));
    to(this.layers!.wind, m.indoors ? 0 : m.weather === "breeze" ? 0.11 : 0.025);
    to(this.layers!.water, ["arrival", "pier", "vista"].includes(m.zone) ? 0.07 : m.zone === "garden" ? 0.02 : 0);
    to(this.layers!.fire, m.zone === "home-in" ? 0.012 : 0);
    if (m.indoors || wet > 0.3 || t < this.next) return;
    if (m.night > 0.6) { // crickets
      for (let i = 0; i < 4; i++) this.tone(4300, 4200, t + i * 0.07, 0.04, 0.012);
      this.next = t + 1.4 + Math.random() * 2.6;
    } else { // birdsong
      const base = 2100 + Math.random() * 1200;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone(base, base * (1.15 + Math.random() * 0.3), t + i * 0.13, 0.09, 0.018);
      this.next = t + (m.zone === "garden" ? 2 : 4.5) + Math.random() * 5;
    }
  }

  /** Wings, when a little flock takes off. */
  flutter() {
    if (this.ctx?.state !== "running") return;
    for (let i = 0; i < 5; i++) this.tone(380 - i * 20, 180, this.ctx.currentTime + i * 0.05, 0.04, 0.025);
  }

  close() {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
    void this.ctx?.close();
    this.ctx = null;
  }
}
