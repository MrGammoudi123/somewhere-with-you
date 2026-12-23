"use client";
import { useEffect, useRef, useState } from "react";
import type { Appearance } from "@/db/schema";
import { renderCharacterPreview } from "@/game/art";
import Backdrop from "./Backdrop";
import { T } from "@/lib/i18n";

const SKINS = ["#fbe0c8", "#f4cfb0", "#f0c39a", "#d9a574", "#b57c52", "#8a5a3b"];
const HAIRS = ["#2a1f1f", "#3b2a2a", "#5a2e2e", "#8a5a2b", "#d9a441", "#e8d9a0", "#c24a6a", "#6a4cc2", "#3a7bd5", "#f5f5f5"];
const OUTFITS = ["#e0709a", "#4f7cd9", "#7a5cd6", "#3fb58a", "#f2a65a", "#d95a5a", "#f4f0ff", "#2f2f46"];

function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-pink-100/70">{label}</p>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button key={c} type="button" aria-label={`${label} ${c}`} onClick={() => onPick(c)} className="h-8 w-8 rounded-full border-2 transition-transform hover:scale-110" style={{ background: c, borderColor: value === c ? "#fff" : "transparent", boxShadow: value === c ? "0 0 0 2px #ff8fb8" : "none" }} />
        ))}
      </div>
    </div>
  );
}

export default function Creator({ initialName, initial, onDone, onCancel }: { initialName: string; initial: Appearance; onDone: () => void; onCancel?: () => void }) {
  const [name, setName] = useState(initialName);
  const [a, setA] = useState<Appearance>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cv = useRef<HTMLCanvasElement>(null);
  const [dir, setDir] = useState<"down" | "left" | "right" | "up">("down");

  useEffect(() => {
    if (cv.current) renderCharacterPreview(cv.current, a, dir);
  }, [a, dir]);

  async function save() {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/me", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, appearance: a }) });
    if (r.ok) return onDone();
    setErr(T.creator.nameError);
    setBusy(false);
  }

  return (
    <Backdrop>
      <div className="glass fadeup w-full max-w-lg rounded-3xl p-5 sm:p-7">
        <h2 className="text-2xl font-extrabold">{T.creator.title}</h2>
        <p className="mt-1 text-sm text-pink-100/70">{T.creator.subtitle}</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-[150px_1fr]">
          <div className="flex flex-col items-center gap-3">
            <div className="grid h-44 w-36 place-items-center rounded-2xl" style={{ background: "linear-gradient(180deg,#3a2c78,#8b4d8a)" }}>
              <canvas ref={cv} className="pixel" style={{ width: 96, height: 144 }} />
            </div>
            <div className="flex gap-1" role="group" aria-label={T.creator.dirLabel}>
              {(["left", "down", "right", "up"] as const).map((d) => (
                <button key={d} type="button" aria-label={d} className={`btn !px-2 !py-1 text-xs ${dir === d ? "!bg-white/30" : ""}`} onClick={() => setDir(d)}>
                  {d === "left" ? "◀" : d === "right" ? "▶" : d === "up" ? "▲" : "▼"}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-pink-100/70">{T.creator.name}</p>
              <input className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder={T.creator.namePh} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-pink-100/70">{T.creator.hair}</p>
              <div className="flex gap-2">
                {(["short", "long", "bun"] as const).map((s) => (
                  <button key={s} type="button" className={`btn flex-1 ${a.hairStyle === s ? "!bg-white/30" : ""}`} onClick={() => setA({ ...a, hairStyle: s })}>
                    {T.creator.hairStyles[s]}
                  </button>
                ))}
              </div>
            </div>
            <Swatches label={T.creator.hairColour} colors={HAIRS} value={a.hair} onPick={(c) => setA({ ...a, hair: c })} />
            <Swatches label={T.creator.skin} colors={SKINS} value={a.skin} onPick={(c) => setA({ ...a, skin: c })} />
            <Swatches label={T.creator.outfit} colors={OUTFITS} value={a.outfit} onPick={(c) => setA({ ...a, outfit: c })} />
          </div>
        </div>
        {err && <p role="alert" className="mt-3 text-sm text-rose-200">{err}</p>}
        <div className="mt-6 flex gap-3">
          {onCancel && (
            <button className="btn" onClick={onCancel}>
              {T.creator.cancel}
            </button>
          )}
          <button className="btn btn-primary flex-1 text-lg" disabled={busy || !name.trim()} onClick={save}>
            {busy ? T.creator.saving : T.creator.save}
          </button>
        </div>
      </div>
    </Backdrop>
  );
}
