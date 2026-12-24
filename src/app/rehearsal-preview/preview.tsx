"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import GameView, { type Info } from "@/components/GameView";
import { TOGETHER } from "@/components/Reactions";
import { KINDS, type Kind } from "@/game/choreography";
import { GALLERY_DOOR, SHOP_DEMO_SPAWN } from "@/game/gallery";
import { nearestFree, ROOMS } from "@/game/rooms";
import { T } from "@/i18n/tn";
import { DEMO, DemoServer, type DemoPress, type DemoWindow } from "@/lib/demo-request";

const points = {
  gallery: SHOP_DEMO_SPAWN.guest,
  island: { x: 440, y: 470 },
  cafe: { x: ROOMS["cafe-in"].x + 126, y: 122 },
  garden: { x: 240, y: 170 },
  home: { x: ROOMS["home-in"].x + 144, y: 118 },
  pier: { x: ROOMS.vista.x + 240, y: 420 },
  cinema: { x: ROOMS["cinema-in"].door.x, y: ROOMS["cinema-in"].door.y + 6 },
  midnight: GALLERY_DOOR,
};
type Place = keyof typeof points;
const night = (p: Place) => (p === "midnight" || p === "pier" || p === "gallery" ? "&hour=22" : "");
const press = (detail: DemoPress) => window.dispatchEvent(new CustomEvent("swy-demo-partner", { detail }));
const noChange = () => () => {};
const readQuery = () => location.search;
const B = "min-h-8 bg-[#574580] px-2 py-1 hover:bg-[#6b57a0]";

/** Both screens at once: one shared demo server in this page, one frame for Eya and one for Iheb. */
function SideBySide({ place, extra }: { place: Place; extra: string }) {
  const [ready] = useState(() => { (window as DemoWindow).__swyDemo = new DemoServer(true); return true; });
  return (
    <main className="fixed inset-0 grid grid-rows-2 gap-1 bg-[#0a0d2a] landscape:grid-cols-2 landscape:grid-rows-1">
      {ready && (["guest", "host"] as const).map((r) => (
        <section key={r} className="relative min-h-0 min-w-0">
          <iframe title={T.bookshop.demo.screenTitle(DEMO[r].name)} src={`/rehearsal-preview?as=${r}&frame&place=${place}${night(place)}${extra}`} className="h-full w-full border-0" allow="autoplay; fullscreen" />
          <p className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 bg-[#28204b]/90 px-2 text-xs text-white">
            {T.bookshop.demo.screenTitle(DEMO[r].name)}
          </p>
        </section>
      ))}
    </main>
  );
}

function ReviewPanel({ place, role }: { place: Place; role: "host" | "guest" }) {
  const [yes, setYes] = useState(true);
  const [open, setOpen] = useState(false);
  const d = T.bookshop.demo;

  return (
    <div className="fixed left-2 top-2 z-50 flex flex-col items-start gap-1">
      <div className="chip flex items-center gap-0.5 px-1 py-1 text-[11px] sm:gap-1 sm:px-1.5">
        <a className={`px-1.5 py-0.5 font-bold sm:px-2 ${role === "guest" ? "bg-[#e0668f] text-white" : "text-[#fff3e0]/80 hover:text-white"}`} href={`?as=guest&place=${place}${night(place)}`}>{DEMO.guest.name}</a>
        <a className={`px-1.5 py-0.5 font-bold sm:px-2 ${role === "host" ? "bg-[#3f86b8] text-white" : "text-[#fff3e0]/80 hover:text-white"}`} href={`?as=host&place=${place}${night(place)}`}>{DEMO.host.name}</a>
        <a className="bg-[#a83f68] px-1.5 py-0.5 font-bold text-white hover:brightness-110 sm:px-2" href={`?duo&place=${place}${night(place)}`}>{T.bookshop.demo.duoShort}</a>
        <button className="px-1.5 py-0.5 font-bold text-[#ffe0a0] hover:text-white sm:px-2" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span>{T.bookshop.demo.shortBadge}</span>
          <span className="hidden sm:inline">{` · ${DEMO.guest.name} & ${DEMO.host.name}`}</span>
        </button>
      </div>
      {open && (
        <aside className="panel max-h-[calc(100dvh-10rem)] max-w-[min(17rem,calc(100vw-16px))] overflow-y-auto px-2.5 py-2 text-xs text-white shadow-lg">

      <p className="mt-2 font-bold text-[#ffd27a]">{d.playAs}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        <a className={`${B} grid place-items-center ${role === "guest" ? "bg-[#e0668f] font-bold" : ""}`} href={`?as=guest&place=${place}${night(place)}`}>{d.eyaBtn}</a>
        <a className={`${B} grid place-items-center ${role === "host" ? "bg-[#3f86b8] font-bold" : ""}`} href={`?as=host&place=${place}${night(place)}`}>{d.ihebBtn}</a>
        <a className={`${B} grid w-full place-items-center bg-[#a83f68] font-bold`} href={`?duo&place=${place}${night(place)}`}>{d.duoBtn}</a>
      </div>

      {place === "gallery" && (
        <button className={`${B} mt-1.5 w-full bg-[#3f86b8] font-bold`} onClick={() => press("spawn-guest")}>
          {d.inviteGuest}
        </button>
      )}

      <p className="mt-2 font-bold text-[#ffd27a]">{d.placesHeading}</p>
      <nav className="mt-1 flex flex-wrap gap-1">
        {(Object.keys(points) as Place[]).map((p) => (
          <a key={p} className={`${B} grid place-items-center ${place === p ? "bg-[#d99a45] font-bold text-[#2a1a0c]" : ""}`} href={`?as=${role}&place=${p}${night(p)}`}>
            {T.bookshop.places[p]}
          </a>
        ))}
      </nav>

      <p className="mt-2 font-bold text-[#ffd27a]">{d.watchHeading}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {TOGETHER.map(([k]) => <button key={k} className={B} onClick={() => press({ perform: k })}>{T.actions[k]}</button>)}
        <button className={`${B} bg-[#a83f68]`} onClick={() => press({ tour: KINDS })}>{d.playAll}</button>
      </div>

      <p className="mt-2 font-bold text-[#ffd27a]">{d.askHeading}</p>
      <div className="mt-1 flex flex-wrap gap-1">{TOGETHER.map(([k]) => <button key={k} className={B} onClick={() => press({ ask: k })}>{T.actions[k]}</button>)}</div>
      <label className="mt-1.5 flex min-h-8 items-center gap-2">
        <input type="checkbox" checked={yes} onChange={(e) => { setYes(e.target.checked); press({ answers: e.target.checked }); }} />
        {d.saysYes}
      </label>

      <p className="mt-1.5 font-bold text-[#ffd27a]">{d.cinemaHeading}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        <button className={B} onClick={() => press("pause")}>{d.pauses}</button>
        <button className={B} onClick={() => press("play")}>{d.plays}</button>
        <button className={B} onClick={() => press("skip")}>{d.skips}</button>
      </div>

          <p className="mt-2 leading-snug text-white/75">{d.aiNote}</p>
          <p className="mt-1 leading-snug text-white/65">{d.noDbNote}</p>
        </aside>
      )}
    </div>
  );
}

export default function RehearsalPreview() {
  const [sampleNow] = useState(() => Date.now());
  const search = useSyncExternalStore(noChange, readQuery, () => null);
  const q = new URLSearchParams(search ?? "");
  const raw = q.get("place");
  const normalized = raw === "bookshop" ? "gallery" : raw;
  const place: Place = normalized && normalized in points ? (normalized as Place) : "gallery";
  const react = KINDS.find((k): k is Kind => k === q.get("react"));

  useEffect(() => {
    if (!react) return;
    const t = setTimeout(() => press({ perform: react }), 2500);
    return () => clearTimeout(t);
  }, [react]);

  if (search === null) return null;
  if (q.has("duo")) return <SideBySide place={place} extra={q.has("probe") ? "&probe" : ""} />;

  // Default directly to Eya (Owner) inside the live Bookshop & Stationery Store!
  const role = q.get("as") === "host" ? ("host" as const) : ("guest" as const);
  const mate = role === "host" ? ("guest" as const) : ("host" as const);
  const pos = place === "gallery"
    ? SHOP_DEMO_SPAWN[role]
    : { ...(role === "guest" ? nearestFree({ x: points[place].x + 28, y: points[place].y + 2 }) : points[place]), dir: place === "cinema" ? ("up" as const) : ("down" as const) };

  const info: Info = {
    me: { id: role === "host" ? 1 : 2, role, onboarded: true, ...DEMO[role] },
    partner: { role: mate, ...DEMO[mate] },
    position: pos,
    relationship: { startDate: "2025-01-15", serverNow: sampleNow, sample: true },
  };

  return (
    <>
      <GameView info={info} onLogout={() => location.reload()} onEditLook={() => {}} />
      {!q.has("frame") && <ReviewPanel place={place} role={role} />}
    </>
  );
}
