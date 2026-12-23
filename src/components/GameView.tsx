"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Appearance } from "@/db/schema";
import { GameBridge } from "@/game/bridge";
import { NetClient, type ChatMsg, type Prompt } from "@/game/net";
import { ZONES } from "@/game/map";
import Journal from "./Journal";
import Midnight from "./Midnight";
import MemoryGallery from "./MemoryGallery";
import { GALLERY_DOOR, inGallery } from "@/game/gallery";
import type { MidnightState } from "@/lib/midnight";

export type Info = {
  me: { id: number; role: "host" | "guest"; name: string; appearance: Appearance; onboarded: boolean };
  partner: { name: string; appearance: Appearance; role: string } | null;
  position: { x: number; y: number; dir: "up" | "down" | "left" | "right" } | null;
};

const EMOTES = [
  ["wave", "👋", "Wave"],
  ["heart", "❤️", "Love"],
  ["laugh", "😂", "Laugh"],
  ["flower", "🌸", "Flower"],
  ["sparkle", "✨", "Sparkle"],
] as const;

function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef<number | null>(null);
  const R = 46;
  const update = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / R, dy / R);
  };
  const end = () => {
    active.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      ref={base}
      aria-label="Movement joystick"
      className="glass relative h-32 w-32 touch-none select-none rounded-full"
      onPointerDown={(e) => {
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => active.current === e.pointerId && update(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white/50 shadow-lg" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
    </div>
  );
}

export default function GameView({ info, onLogout, onEditLook }: { info: Info; onLogout: () => void; onEditLook: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const bridge = useRef<GameBridge | null>(null);
  const net = useRef<NetClient | null>(null);
  const chatInput = useRef<HTMLInputElement>(null);

  const [zone, setZone] = useState<{ id: string; n: number } | null>(null);
  const [status, setStatus] = useState<"online" | "reconnecting">("online");
  const [partnerHere, setPartnerHere] = useState(false);
  const [partnerName, setPartnerName] = useState(info.partner?.name ?? "Your partner");
  const [log, setLog] = useState<ChatMsg[]>([]);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [toast, setToast] = useState("");
  const [near, setNear] = useState(false);
  const [sitting, setSitting] = useState(false);
  const [touch, setTouch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [journal, setJournal] = useState(false);
  const [text, setText] = useState("");
  const [showLog, setShowLog] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
  }, []);

  useEffect(() => {
    let disposed = false;
    let game: { destroy(removeCanvas: boolean): void } | null = null;
    const pos = info.position ?? { x: 29.5 * 16, y: 33 * 16, dir: "down" as const };
    const b = new GameBridge(info.me, pos, inGallery(pos) ? "gallery" : "arrival");
    bridge.current = b;
    let counter = 0;
    b.onZone = (id) => setZone({ id, n: ++counter });
    const n = new NetClient(b, {
      onStatus: setStatus,
      onMessages: (m) => setLog((old) => [...old, ...m.filter((x) => !old.some((o) => o.id === x.id))].slice(-60)),
      onPrompt: setPrompt,
      onToast: say,
      onUnauthorized: () => onLogout(),
    });
    net.current = n;
    (async () => {
      // A saved gallery position is restored only after checking this server run's event.
      if (inGallery(pos)) {
        let allowed = false;
        try {
          const r = await fetch("/api/world/midnight", {cache:"no-store"});
          const state: MidnightState = await r.json();
          allowed = r.ok && state.eventAt !== null && state.serverNow >= state.eventAt;
        } catch { /* fail closed */ }
        if (!allowed) b.local = {...GALLERY_DOOR, dir:"down", zone:"hill", moving:false, pose:"none"};
        b.galleryUnlocked=allowed;
      }
      const { createGame } = await import("@/game/createGame");
      if (disposed || !host.current) return;
      game = createGame(host.current, b);
      n.start();
    })();
    const poll = setInterval(() => {
      setNear(!!b.scene?.nearPartner());
      const p = b.partner;
      setPartnerHere(!!p?.online);
      if (p?.name) setPartnerName(p.name);
    }, 300);
    const hour = new URLSearchParams(window.location.search).get("hour");
    if (hour) b.hourOverride = Number(hour);
    return () => {
      disposed = true;
      clearInterval(poll);
      n.stop();
      game?.destroy(true);
      bridge.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && document.activeElement !== chatInput.current) {
        e.preventDefault();
        chatInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function emote(key: string) {
    bridge.current?.scene?.localEmote(key);
    net.current?.sendEmote(key);
  }

  async function couple(kind: "hug" | "hands") {
    if (!bridge.current?.scene?.canInteract()) return say("Stand up first.");
    const r = await fetch("/api/world/interact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "request", kind }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string };
    say(r.ok ? `Waiting for ${partnerName}…` : (d.error ?? "Not right now."));
  }

  async function respond(accept: boolean) {
    if (!prompt) return;
    const id = prompt.id;
    setPrompt(null);
    await fetch("/api/world/interact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "respond", id, accept }) });
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    chatInput.current?.blur();
    bridge.current?.scene?.showBubble(true, t);
    const r = await fetch("/api/world/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
    if (!r.ok) say("Message didn't send. Try again.");
  }

  const zoneInfo = zone ? ZONES.find((z) => z.id === zone.id) : null;
  const recent = log.slice(-4);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#1d2342]">
      <div ref={host} className="absolute inset-0" />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          {zoneInfo && (
            <div key={zone!.n} className="zone-banner glass rounded-2xl px-4 py-2">
              <p className="text-sm font-extrabold leading-tight">{zoneInfo.name}</p>
              <p className="text-xs text-pink-100/75">{zoneInfo.blurb}</p>
            </div>
          )}
        </div>
        <div className="pointer-events-auto relative flex items-center gap-2">
          <div className="glass flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold">
            <span className={`h-2 w-2 rounded-full ${status === "reconnecting" ? "bg-amber-300" : partnerHere ? "bg-emerald-300" : "bg-slate-400"}`} />
            {status === "reconnecting" ? "Reconnecting…" : partnerHere ? `${partnerName} is here` : `Waiting for ${partnerName}`}
          </div>
          <button className="glass grid h-9 w-9 place-items-center rounded-full text-lg" aria-label="Menu" onClick={() => setMenu((v) => !v)}>
            ☰
          </button>
          {menu && (
            <div className="glass absolute right-0 top-11 w-48 rounded-2xl p-2 text-sm font-semibold">
              <button className="block w-full rounded-xl px-3 py-2 text-left hover:bg-white/10" onClick={() => { setMenu(false); setJournal(true); }}>
                📖 Shared journal
              </button>
              <button className="block w-full rounded-xl px-3 py-2 text-left hover:bg-white/10" onClick={() => { setMenu(false); onEditLook(); }}>
                👗 Change my look
              </button>
              <button className="block w-full rounded-xl px-3 py-2 text-left hover:bg-white/10" onClick={() => { setMenu(false); setShowLog((v) => !v); }}>
                💬 Chat history
              </button>
              <button className="block w-full rounded-xl px-3 py-2 text-left hover:bg-white/10" onClick={onLogout}>
                🚪 Leave for now
              </button>
            </div>
          )}
        </div>
      </div>

      {/* toast */}
      {toast && <div className="glass pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-semibold">{toast}</div>}

      {/* consent prompt */}
      {prompt && (
        <div className="glass absolute left-1/2 top-1/3 w-[min(92vw,22rem)] -translate-x-1/2 rounded-3xl p-5 text-center">
          <p className="text-4xl">{prompt.kind === "hug" ? "🤗" : "🤝"}</p>
          <p className="mt-2 text-lg font-extrabold">{prompt.from} would like to {prompt.kind === "hug" ? "give you a hug" : "hold your hand"}</p>
          <div className="mt-4 flex gap-3">
            <button className="btn flex-1" onClick={() => respond(false)}>
              Not now
            </button>
            <button className="btn btn-primary flex-1" onClick={() => respond(true)}>
              Yes 💗
            </button>
          </div>
        </div>
      )}

      {/* chat log */}
      {(showLog || recent.length > 0) && (
        <div className={`pointer-events-none absolute left-3 ${touch ? "bottom-56" : "bottom-32"} w-[min(80vw,22rem)] space-y-1`}>
          {(showLog ? log.slice(-14) : recent.filter((m) => Date.now() - m.at < 12000)).map((m) => (
            <p key={m.id} className="glass w-fit max-w-full rounded-2xl px-3 py-1 text-sm">
              <b className={m.mine ? "text-pink-200" : "text-amber-200"}>{m.mine ? info.me.name : partnerName}</b> {m.text}
            </p>
          ))}
        </div>
      )}

      {/* bottom: joystick / actions / chat */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end justify-between gap-2">
          <div className="pointer-events-auto">{touch && <Joystick onMove={(x, y) => bridge.current && (bridge.current.joystick = { x, y })} />}</div>
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <div className="flex gap-1.5">
              <button className={`btn glass !px-3 ${near ? "!bg-pink-400/60" : ""}`} onClick={() => couple("hug")} title="Hug (needs to be close)">
                🤗 <span className="hidden sm:inline">Hug</span>
              </button>
              <button className={`btn glass !px-3 ${near ? "!bg-pink-400/60" : ""}`} onClick={() => couple("hands")} title="Hold hands">
                🤝 <span className="hidden sm:inline">Hands</span>
              </button>
              <button className={`btn glass !px-3 ${sitting ? "!bg-white/30" : ""}`} onClick={() => setSitting(!!bridge.current?.scene?.toggleSit())} title="Sit">
                🪑 <span className="hidden sm:inline">Sit</span>
              </button>
            </div>
            <div className="glass flex gap-0.5 rounded-2xl p-1">
              {EMOTES.map(([k, e, l]) => (
                <button key={k} aria-label={l} className="grid h-9 w-9 place-items-center rounded-xl text-xl hover:bg-white/15 active:scale-90 sm:h-10 sm:w-10" onClick={() => emote(k)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
        </div>
        <form onSubmit={send} className="pointer-events-auto flex max-w-md gap-2">
          <input ref={chatInput} className="input glass !py-2 text-sm" placeholder={touch ? "Say something…" : "Press Enter to talk…"} value={text} maxLength={240} onChange={(e) => setText(e.target.value)} />
          <button className="btn glass !px-3">➤</button>
        </form>
      </div>

      <MemoryGallery zone={zone?.id ?? "arrival"} bridge={bridge} touch={touch} />
      <Midnight role={info.me.role} zone={zone?.id ?? "arrival"} bridge={bridge} />
      {journal && <Journal onClose={() => setJournal(false)} />}
    </div>
  );
}
