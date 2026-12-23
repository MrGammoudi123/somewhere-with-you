"use client";
import { useState } from "react";
import Backdrop from "./Backdrop";
import { T } from "@/lib/i18n";

export default function Gate({ onEnter }: { onEnter: () => void }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
      if (r.ok) return onEnter();
      setErr(r.status === 429 ? T.gate.rateLimited : r.status === 401 ? T.gate.badCode : T.errors.network);
    } catch {
      setErr(T.gate.network);
    }
    setBusy(false);
  }

  return (
    <Backdrop>
      <div className="fadeup w-full max-w-md text-center">
        <p className="mb-3 text-xs uppercase tracking-[0.35em] text-pink-200/80">{T.gate.tagline}</p>
        <h1 className="text-5xl font-extrabold leading-tight sm:text-6xl" style={{ textShadow: "0 4px 30px rgba(255,143,184,.55)" }}>
          Somewhere
          <br />
          With You
        </h1>
        <p className="mx-auto mt-5 max-w-xs text-pink-100/80">{T.gate.subtitle}</p>
        <form onSubmit={submit} className="glass mt-9 rounded-3xl p-5 text-left">
          <label className="mb-2 block text-sm font-semibold text-pink-100" htmlFor="code">
            {T.gate.label}
          </label>
          <input id="code" className="input text-center text-lg tracking-widest" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={T.gate.placeholder} value={code} onChange={(e) => setCode(e.target.value)} />
          {err && <p role="alert" className="mt-3 text-center text-sm text-rose-200">{err}</p>}
          <button className="btn btn-primary mt-4 w-full text-lg" disabled={busy || code.trim().length < 4}>
            {busy ? T.gate.busy : T.gate.submit}
          </button>
        </form>
        <p className="mt-6 text-xs text-white/40">{T.gate.footer}</p>
      </div>
    </Backdrop>
  );
}
