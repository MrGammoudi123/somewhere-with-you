"use client";
import { useEffect, useState } from "react";
import Backdrop from "./Backdrop";

const LINES = ["Somewhere beyond the noise,", "past a bridge of lanterns,", "there is an island that only exists for two.", "Someone is already waiting for you."];

/** Short cinematic title sequence shown after the invitation is accepted. */
export default function Intro({ name, onDone }: { name: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= LINES.length) return;
    const t = setTimeout(() => setN((v) => v + 1), 2300);
    return () => clearTimeout(t);
  }, [n]);
  const done = n >= LINES.length;
  return (
    <Backdrop>
      <div className="max-w-md text-center">
        <p className="mb-8 text-sm uppercase tracking-[0.3em] text-pink-200/70">Welcome, {name}</p>
        <div className="min-h-40 space-y-3 text-2xl font-semibold leading-snug sm:text-3xl">
          {LINES.slice(0, n + 1).map((l, i) => (
            <p key={i} className="fadeup" style={{ opacity: i <= n ? 1 : 0 }}>
              {l}
            </p>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center gap-3">
          <button className={`btn btn-primary px-8 py-3 text-lg transition-opacity duration-1000 ${done ? "opacity-100" : "opacity-0"}`} onClick={onDone} disabled={!done}>
            Cross the bridge
          </button>
          {!done && (
            <button className="text-xs text-white/50 underline" onClick={onDone}>
              Skip
            </button>
          )}
        </div>
      </div>
    </Backdrop>
  );
}
