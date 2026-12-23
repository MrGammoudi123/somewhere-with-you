"use client";
import { useSyncExternalStore } from "react";
import GameView, { type Info } from "@/components/GameView";
import { GALLERY_DOOR } from "@/game/gallery";
import { ROOMS } from "@/game/rooms";

const points = {
  cinema: { x: ROOMS["cinema-in"].door.x, y: ROOMS["cinema-in"].door.y + 6 },
  island: { x: 440, y: 470 },
  cafe: { x: ROOMS["cafe-in"].x + 126, y: 102 },
  garden: { x: 240, y: 164 },
  home: { x: ROOMS["home-in"].x + 38, y: 88 },
  pier: { x: ROOMS.vista.x + 240, y: 420 },
  midnight: GALLERY_DOOR,
};
type Place = keyof typeof points;
const labels: Record<Place, string> = { cinema: "Cinema", island: "Island", cafe: "Café", garden: "Garden", home: "Home", pier: "Stars", midnight: "Midnight" };
const press = (action: "pause" | "play" | "skip") => window.dispatchEvent(new CustomEvent("swy-demo-partner", { detail: action }));
const noChange = () => () => {};
const readPlace = (): Place => {
  const raw = new URLSearchParams(location.search).get("place");
  return raw && raw in points ? (raw as Place) : "cinema";
};

export default function RehearsalPreview() {
  const place = useSyncExternalStore(noChange, readPlace, () => null);
  if (!place) return null;
  const info: Info = {
    me: { id: 1, role: "host", name: "Iheb", onboarded: true, appearance: { skin: "#f0c39a", hair: "#3b2a2a", hairStyle: "short", outfit: "#4f7cd9" } },
    partner: { name: "Eya", role: "guest", appearance: { skin: "#f0c39a", hair: "#3b2a2a", hairStyle: "long", outfit: "#e0709a" } },
    position: { ...points[place], dir: "up" },
  };
  return (
    <>
      <GameView info={info} onLogout={() => location.reload()} onEditLook={() => {}} />
      <details className="fixed left-2 top-12 z-50 max-w-[min(19rem,calc(100vw-16px))] bg-[#28204b]/95 px-2 py-1 text-xs text-white shadow-lg">
        <summary className="cursor-pointer font-bold">Demo · simulated partner</summary>
        <p className="mt-1.5 font-bold text-[#ffd27a]">Cinema partner (simulated)</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <button className="bg-[#574580] px-2 py-1" onClick={() => press("pause")}>Partner pauses</button>
          <button className="bg-[#574580] px-2 py-1" onClick={() => press("play")}>Partner plays</button>
          <button className="bg-[#574580] px-2 py-1" onClick={() => press("skip")}>Partner skips 30s</button>
        </div>
        <p className="mt-1.5 font-bold text-[#ffd27a]">Review map</p>
        <nav className="mt-1 flex flex-wrap gap-1">
          {(Object.keys(points) as Place[]).map((p) => <a key={p} className="bg-[#574580] px-2 py-1" href={`?place=${p}${p === "midnight" || p === "pier" ? "&hour=22" : ""}`}>{labels[p]}</a>)}
        </nav>
        <p className="mt-1.5">No accounts, no database, no saved data: everything stays in this tab and a refresh resets it. Real two-player sync is tested separately, not here.</p>
      </details>
    </>
  );
}
