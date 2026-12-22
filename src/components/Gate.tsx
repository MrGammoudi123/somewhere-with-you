"use client";
import { useState } from "react";
import Backdrop from "./Backdrop";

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
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      setErr(d.error ?? "Something went wrong.");
    } catch {
      setErr("Can't reach the island right now. Check your connection.");
    }
    setBusy(false);
  }

  return (
    <Backdrop>
      <div className="fadeup w-full max-w-md text-center">
        <p className="mb-3 text-xs uppercase tracking-[0.35em] text-pink-200/80">a private world for two</p>
        <h1 className="text-5xl font-extrabold leading-tight sm:text-6xl" style={{ textShadow: "0 4px 30px rgba(255,143,184,.55)" }}>
          Somewhere
          <br />
          With You
        </h1>
        <p className="mx-auto mt-5 max-w-xs text-pink-100/80">Even when we&apos;re apart, we have somewhere to be together.</p>
        <form onSubmit={submit} className="glass mt-9 rounded-3xl p-5 text-left">
          <label className="mb-2 block text-sm font-semibold text-pink-100" htmlFor="code">
            Your invitation
          </label>
          <input id="code" className="input text-center text-lg tracking-widest" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="••••-••••-••••" value={code} onChange={(e) => setCode(e.target.value)} />
          {err && <p className="mt-3 text-center text-sm text-rose-200">{err}</p>}
          <button className="btn btn-primary mt-4 w-full text-lg" disabled={busy || code.trim().length < 4}>
            {busy ? "Opening the gate…" : "Open the gate"}
          </button>
        </form>
        <p className="mt-6 text-xs text-white/40">Only two people hold a key to this island.</p>
      </div>
    </Backdrop>
  );
}
