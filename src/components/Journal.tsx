"use client";
import { useEffect, useState } from "react";

type Entry = { id: number; title: string; body: string; at: number; author: string; mine: boolean };

export default function Journal({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");

  const load = async () => {
    const r = await fetch("/api/journal", { cache: "no-store" });
    if (r.ok) setEntries(((await r.json()) as { entries: Entry[] }).entries);
  };
  useEffect(() => {
    void load();
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/journal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, body }) });
    if (!r.ok) return setErr("Write a title and a memory first.");
    setTitle("");
    setBody("");
    setErr("");
    void load();
  }

  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-black/50 p-3" onClick={onClose}>
      <div className="glass flex max-h-[88vh] w-full max-w-lg flex-col rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">📖 Our journal</h2>
          <button className="btn !px-3 !py-1" onClick={onClose}>
            ✕
          </button>
        </div>
        <form onSubmit={add} className="mt-4 space-y-2">
          <input className="input" placeholder="A title for this memory" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="input min-h-20" placeholder="What do you want to remember?" value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} />
          {err && <p className="text-sm text-rose-200">{err}</p>}
          <button className="btn btn-primary w-full">Save to our journal</button>
        </form>
        <div className="mt-4 space-y-3 overflow-y-auto pr-1">
          {entries.length === 0 && <p className="py-6 text-center text-sm text-white/50">Your first memory is waiting to be written.</p>}
          {entries.map((e) => (
            <article key={e.id} className="rounded-2xl bg-white/8 p-3" style={{ background: "rgba(255,255,255,0.07)" }}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-bold">{e.title}</h3>
                <time className="shrink-0 text-xs text-white/50">{new Date(e.at).toLocaleDateString()}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-pink-50/90">{e.body}</p>
              <p className={`mt-1 text-xs ${e.mine ? "text-pink-200" : "text-amber-200"}`}>— {e.author}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
