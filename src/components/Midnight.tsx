"use client";
import { useEffect, useRef, useState } from "react";
import type { GameBridge } from "@/game/bridge";
import { countdownText, estimatedNow, remainingSeconds, revealPhase, SHOW_MS, type MidnightState, type Role } from "@/lib/midnight";

type Sample = MidnightState & { receivedAt: number };
const colors = ["#ffd88b", "#ffa5ce", "#9be5ff", "#c0a8ff"];
const bursts = [{x:25,y:30,t:1.5},{x:74,y:23,t:3},{x:49,y:42,t:5},{x:18,y:18,t:7},{x:80,y:39,t:8.5},{x:52,y:18,t:10},{x:33,y:41,t:12}];

// Deterministic pixel animation: a common server-relative elapsed time, no random or client wall clock.
function Fireworks({ elapsed }: { elapsed: number }) {
  const t = elapsed / 1000;
  return <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 100 70" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
    {bursts.map((b, i) => {
      const age = t - b.t;
      if (age < 0 || age > 3.3) return null;
      return <g key={i} opacity={Math.max(0, 1 - age / 3.3)}>
        {Array.from({length:24}, (_,j) => {
          const a = j * Math.PI / 12 + i * .17;
          const r = Math.min(17, age * 10) * (j % 3 === 0 ? .65 : 1);
          return <rect key={j} x={Math.round(b.x + Math.cos(a)*r)} y={Math.round(b.y + Math.sin(a)*r + age*age*.7)} width=".9" height=".9" fill={colors[(i+j)%4]} />;
        })}
      </g>;
    })}
  </svg>;
}

export default function Midnight({ role, zone, bridge }: { role: Role; zone: string; bridge: React.RefObject<GameBridge | null> }) {
  const [sample, setSample] = useState<Sample | null>(null);
  const [mono, setMono] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [closedEvent, setClosedEvent] = useState("");
  const [replayAt, setReplayAt] = useState<number | null>(null);
  const last = useRef(0);
  const accept = (s: MidnightState) => {
    if (s.serverNow < last.current) return; // ignore an older overlapping response
    last.current = s.serverNow;
    const receivedAt = performance.now();
    setSample({ ...s, receivedAt });
    setMono(receivedAt);
  };
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const r = await fetch("/api/world/midnight", { cache: "no-store" });
        if (r.ok && !stopped) accept(await r.json());
      } catch { /* countdown remains anchored; wait for server confirmation */ }
      if (!stopped) timer = setTimeout(poll, 500);
    }
    void poll();
    const animation = setInterval(() => setMono(performance.now()), 100);
    return () => { stopped = true; clearTimeout(timer); clearInterval(animation); };
  }, []);
  const at = sample?.eventAt ?? null;
  const now = sample ? estimatedNow(sample, mono) : 0;
  const confirmed = !!sample && at !== null && sample.serverNow >= at;
  const elapsed = confirmed && at !== null ? Math.max(0, now - at) : -1;
  const eventKey = sample ? sample.mode + ":" + at : "";
  const automatic = confirmed && zone === "hill" && closedEvent !== eventKey;
  const showing = automatic || replayAt !== null;
  const playback = replayAt !== null ? Math.max(0, mono - replayAt) : elapsed;
  const phase = revealPhase(playback);
  const nightfall = at !== null && at - now <= 60_000;
  const lanternCelebration = (confirmed && elapsed >= 1500) || (replayAt !== null && playback >= 1500);
  useEffect(() => {
    if (bridge.current && sample) {
      bridge.current.midnight = { lit: sample.lit, celebration: lanternCelebration, nightfall };
      bridge.current.galleryUnlocked = confirmed;
    }
  }, [bridge, sample, lanternCelebration, nightfall, confirmed]);

  async function action(action: "light" | "start") {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/world/midnight", { method: "POST", headers: {"content-type":"application/json"}, body: JSON.stringify({action}) });
      const data = await r.json();
      if (r.ok) accept(data);
      else setError(data.error ?? "Try again.");
    } catch { setError("Connection unavailable. Try again."); }
    finally { setBusy(false); }
  }
  function close() { setClosedEvent(eventKey); setReplayAt(null); }
  function replay() { setReplayAt(performance.now()); }
  if (!sample) return null;
  const seconds = at === null ? 0 : remainingSeconds(at, now);
  const lit = sample.lit;
  return <>
    <aside className="midnight-hud absolute left-1/2 top-[5.2rem] z-10 w-[min(92vw,360px)] -translate-x-1/2 rounded-2xl border border-amber-200/35 bg-[#171a32]/90 px-3 py-2 text-center text-xs text-amber-50 shadow-lg sm:top-16">
      <p className="font-bold tracking-wide text-amber-200">{sample.mode === "rehearsal" ? "LOCAL REHEARSAL · 60s" : "MIDNIGHT HILL · TUNIS"}</p>
      {at === null ? <p className="mt-1">Meet at the bridge. {role === "host" ? <button className="btn !py-1 !px-2" disabled={busy} onClick={() => action("start")}>Start rehearsal</button> : "Waiting for Host to start."}</p> :
        confirmed ? <p className="mt-1">Happy New Year! <button className="btn !py-1 !px-2" onClick={replay}>Replay finale</button></p> :
        <><output aria-label="Shared countdown" data-event-at={at} className="block text-xl font-black tabular-nums">{countdownText(seconds)}</output>
          <p>{seconds === 0 ? "Waiting for server confirmation…" : zone === "hill" ? "Stay together and watch the sky." : zone === "arrival" ? "Meet at the bridge. Light your half, then follow the golden lanterns north." : "Follow the golden lanterns north to Midnight Hill."}</p>
          <p className="mt-1" aria-label="Shared lantern status">Host {lit.host ? "◆ lit" : "◇ waiting"} · Guest {lit.guest ? "◆ lit" : "◇ waiting"}</p>
          {zone === "arrival" && !lit[role] && <button className="btn mt-1 !py-1 !px-3" disabled={busy} onClick={() => action("light")}>Light my half</button>}
        </>}
      {error && <p role="alert" className="text-rose-200">{error}</p>}
    </aside>
    {showing && <section role="dialog" aria-label="Midnight finale" data-phase={phase} className="absolute inset-0 z-30 grid place-items-center overflow-hidden bg-[#10152d]/45 px-4 text-center text-amber-50">
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1029]/65 via-[#23284d]/10 to-[#372542]/50 pointer-events-none" />
      {phase === "fireworks" && <Fireworks elapsed={playback} />}
      <div className="relative max-w-sm rounded-3xl border border-amber-100/20 bg-[#171a32]/75 px-6 py-6 shadow-2xl">
        {phase === "quiet" ? <><p className="text-amber-200">Midnight Hill</p><h2 className="mt-3 text-2xl font-bold">A moment of quiet…</h2></> : <>
          <p className="text-amber-200 text-xs tracking-widest">1 JANUARY 2027 · AFRICA/TUNIS</p>
          <div aria-hidden="true" className="mx-auto my-3 flex justify-center gap-3"><span className="midnight-lantern">◆</span><span className="midnight-lantern">◆</span></div>
          <h2 className="text-3xl font-black">Happy New Year!</h2>
          <p className="mt-3 text-sm">A new year begins, here together.</p>
          <p className="mt-3 text-xs text-amber-200">Private message placeholder · awaiting approval</p>
          <p className="mt-4 text-sm">✦ A keepsake key for the Castle Library ✦</p>
        </>}
        {playback >= SHOW_MS && <div className="mt-5 flex flex-wrap justify-center gap-2"><button className="btn" onClick={replay}>Replay</button><button className="btn btn-primary" onClick={close}>Back to the island</button></div>}
        {playback < SHOW_MS && <button className="btn mt-4 !py-1" onClick={close}>Return to island</button>}
      </div>
    </section>}
  </>;
}
