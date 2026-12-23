"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import GameView, { type Info } from "@/components/GameView";
import { TOGETHER } from "@/components/Reactions";
import { KINDS, type Kind } from "@/game/choreography";
import { GALLERY_DOOR } from "@/game/gallery";
import { nearestFree, ROOMS } from "@/game/rooms";
import { T } from "@/i18n/tn";
import { DEMO, DemoServer, type DemoPress, type DemoWindow } from "@/lib/demo-request";

const points = {
  island: { x: 440, y: 470 },
  cafe: { x: ROOMS["cafe-in"].x + 126, y: 122 },
  garden: { x: 240, y: 170 },
  home: { x: ROOMS["home-in"].x + 144, y: 118 },
  pier: { x: ROOMS.vista.x + 240, y: 420 },
  cinema: { x: ROOMS["cinema-in"].door.x, y: ROOMS["cinema-in"].door.y + 6 },
  midnight: GALLERY_DOOR,
};
type Place = keyof typeof points;
const labels: Record<Place, string> = { island: "Island", cafe: "Café", garden: "Garden", home: "Home", pier: "Stars", cinema: "Cinema", midnight: "Midnight" };
const night = (p: Place) => (p === "midnight" || p === "pier" ? "&hour=22" : "");
const press = (detail: DemoPress) => window.dispatchEvent(new CustomEvent("swy-demo-partner", { detail }));
const noChange = () => () => {};
const readQuery = () => location.search;
const B = "min-h-9 bg-[#574580] px-2 py-1 hover:bg-[#6b57a0]";

/** Both screens at once: one demo server in this page, one frame for each of them. */
function SideBySide({ place, extra }: { place: Place; extra: string }) {
  const [ready] = useState(() => { (window as DemoWindow).__swyDemo = new DemoServer(true); return true; });
  return (
    <main className="fixed inset-0 grid grid-rows-2 gap-1 bg-[#0a0d2a] landscape:grid-cols-2 landscape:grid-rows-1">
      {ready && (["host", "guest"] as const).map((r) => (
        <section key={r} className="relative min-h-0 min-w-0">
          <iframe title={`${DEMO[r].name}'s screen`} src={`/rehearsal-preview?as=${r}&frame&place=${place}${night(place)}${extra}`} className="h-full w-full border-0" allow="autoplay; fullscreen" />
          <p className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 bg-[#28204b]/90 px-2 text-xs text-white">{DEMO[r].name}&apos;s screen</p>
        </section>
      ))}
    </main>
  );
}

function ReviewPanel() {
  const [yes, setYes] = useState(true);
  const [open] = useState(() => window.innerWidth >= 1000);
  return (
    <details open={open} className="fixed left-2 top-12 z-50 max-h-[calc(100dvh-9rem)] max-w-[min(17.5rem,calc(100vw-16px))] overflow-y-auto bg-[#28204b]/95 px-2.5 py-1.5 text-xs text-white shadow-lg">
      <summary className="cursor-pointer font-bold">Demo · simulated partner</summary>
      <p className="mt-2 font-bold text-[#ffd27a]">Watch a reaction</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {TOGETHER.map(([k]) => <button key={k} className={B} onClick={() => press({ perform: k })}>{T.actions[k]}</button>)}
        <button className={`${B} bg-[#a83f68]`} onClick={() => press({ tour: KINDS })}>Play all</button>
      </div>
      <p className="mt-2 font-bold text-[#ffd27a]">Eya asks you</p>
      <div className="mt-1 flex flex-wrap gap-1">{TOGETHER.map(([k]) => <button key={k} className={B} onClick={() => press({ ask: k })}>{T.actions[k]}</button>)}</div>
      <label className="mt-2 flex min-h-9 items-center gap-2"><input type="checkbox" checked={yes} onChange={(e) => { setYes(e.target.checked); press({ answers: e.target.checked }); }} />Eya says yes when you ask</label>
      <p className="mt-1 font-bold text-[#ffd27a]">Cinema partner</p>
      <div className="mt-1 flex flex-wrap gap-1">
        <button className={B} onClick={() => press("pause")}>Pauses</button><button className={B} onClick={() => press("play")}>Plays</button><button className={B} onClick={() => press("skip")}>Skips 30s</button>
      </div>
      <p className="mt-2 font-bold text-[#ffd27a]">Go to</p>
      <nav className="mt-1 flex flex-wrap gap-1">
        {(Object.keys(points) as Place[]).map((p) => <a key={p} className={`${B} grid place-items-center`} href={`?place=${p}${night(p)}`}>{labels[p]}</a>)}
        <a className={`${B} grid place-items-center bg-[#a83f68]`} href="?duo">Two players, side by side</a>
      </nav>
      <p className="mt-2 leading-snug text-white/80">No account, no database, nothing saved: everything stays in this tab. The rules are the real ones; the network and Eya are simulated.</p>
    </details>
  );
}

export default function RehearsalPreview() {
  const search = useSyncExternalStore(noChange, readQuery, () => null);
  const q = new URLSearchParams(search ?? ""), raw = q.get("place"), place: Place = raw && raw in points ? (raw as Place) : "island";
  const react = KINDS.find((k): k is Kind => k === q.get("react"));
  useEffect(() => {
    if (!react) return;
    const t = setTimeout(() => press({ perform: react }), 2500);
    return () => clearTimeout(t);
  }, [react]);
  if (search === null) return null;
  if (q.has("duo")) return <SideBySide place={place} extra={q.has("probe") ? "&probe" : ""} />;
  const role = q.get("as") === "guest" ? "guest" as const : "host" as const, mate = role === "host" ? "guest" as const : "host" as const, at = points[place];
  const info: Info = {
    me: { id: role === "host" ? 1 : 2, role, onboarded: true, ...DEMO[role] },
    partner: { role: mate, ...DEMO[mate] },
    position: { ...(role === "guest" ? nearestFree({ x: at.x + 30, y: at.y + 2 }) : at), dir: place === "cinema" ? "up" : "down" },
  };
  return (
    <>
      <GameView info={info} onLogout={() => location.reload()} onEditLook={() => {}} />
      {!q.has("frame") && <ReviewPanel />}
    </>
  );
}
