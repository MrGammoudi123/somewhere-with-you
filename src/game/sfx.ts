/**
 * Original sound effects, synthesized with the Web Audio API (no audio files, no licences).
 * Sound starts only after a player gesture (browser autoplay rules) and can be muted from the menu.
 * Ambient music is intentionally not included yet (see docs/M008_NOTES.md).
 */
type Sfx = "pop" | "chime" | "tap" | "bell" | "steam";

const KEY = "swy-sound";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function soundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY) !== "off";
}

export function setSoundEnabled(on: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, on ? "on" : "off");
  if (on) ensure();
  else if (master) master.gain.value = 0;
}

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Call from the first user gesture so later sounds are allowed. */
export function unlockSound() {
  if (soundEnabled()) ensure();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(master!);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.02);
}

const RECIPES: Record<Sfx, () => void> = {
  pop: () => tone(660, 0, 0.12, "sine", 0.25, 990),
  tap: () => tone(480, 0, 0.05, "triangle", 0.18),
  chime: () => {
    tone(523.25, 0, 0.5, "sine", 0.3);
    tone(659.25, 0.12, 0.5, "sine", 0.26);
    tone(783.99, 0.24, 0.8, "sine", 0.22);
  },
  bell: () => {
    tone(392, 0, 1.6, "sine", 0.28);
    tone(784, 0, 1.2, "sine", 0.08);
  },
  steam: () => tone(220, 0, 0.7, "sawtooth", 0.04, 440),
};

export function play(name: Sfx) {
  if (!soundEnabled()) return;
  if (!ensure() || !master) return;
  master.gain.value = 0.22;
  try {
    RECIPES[name]();
  } catch {
    /* audio is optional; never break gameplay */
  }
}
