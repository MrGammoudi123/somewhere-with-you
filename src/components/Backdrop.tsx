"use client";
import { useMemo } from "react";

/** Twilight sky with stars and drifting sakura petals, used on the gate and intro screens. */
export default function Backdrop({ children }: { children: React.ReactNode }) {
  const stars = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ l: (i * 37.3) % 100, t: (i * 53.7) % 70, d: (i % 7) * 0.45 })), []);
  const petals = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ l: (i * 29.1) % 100, dur: 9 + (i % 5) * 3, delay: -(i * 1.7) })), []);
  return (
    <div className="relative min-h-dvh overflow-hidden" style={{ background: "linear-gradient(180deg,#120f2b 0%,#2a1d5c 55%,#7a3f7e 88%,#e58aa6 100%)" }}>
      {stars.map((s, i) => (
        <span key={i} className="star" style={{ left: `${s.l}%`, top: `${s.t}%`, animationDelay: `${s.d}s` }} />
      ))}
      {petals.map((p, i) => (
        <span key={i} className="petal-fall" style={{ left: `${p.l}%`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }} />
      ))}
      <div className="relative z-10 grid min-h-dvh place-items-center px-5 py-10">{children}</div>
    </div>
  );
}
