"use client";

import { useEffect, useRef, useState } from "react";
import type { GameBridge } from "@/game/bridge";
import { GALLERY_DOOR, GALLERY_FRAMES, galleryActionAt, gallerySpawn, type FrameId, type GalleryAction } from "@/game/gallery";
import type { MidnightState } from "@/lib/midnight";

const frameDetails: Record<FrameId, string> = {
  library: "An empty frame for a future library memory.",
  pizza: "An empty frame for a recipe you may make together someday.",
  months: "An old joke about how long five months felt. Not a live counter.",
};
const neutralPixels: Record<FrameId, string[]> = {
  library: ["........","..GGGG..",".GWWWWG.",".GWGWGG.",".GWGWGG.",".GWWWWG.","..GGGG..","........"],
  pizza: ["........","...GG...", "..GPPG..", ".GPPPPG.", ".GPPGPG.", ".GGGGGG.", "........","........"],
  months: ["........","..GGGG..",".GWWWWG.",".GWWPPG.",".GWPWWG.",".GWWWWG.","..GGGG..","........"],
};
function PixelFrame({ id }: { id: FrameId }) {
  const colors: Record<string,string> = { ".":"#e8d6b5", G:"#a67c51", W:"#f8ecd4", P:"#c18d7e" };
  return <div className="mx-auto grid w-36 grid-cols-8 border-[6px] border-[#a9794a] bg-[#e8d6b5] p-2 shadow-inner" aria-hidden="true">
    {neutralPixels[id].flatMap((row,y)=>[...row].map((color,x)=><span key={y*8+x} className="aspect-square" style={{background:colors[color]}}/>))}
  </div>;
}

export default function MemoryGallery({ zone, bridge, touch }: { zone: string; bridge: React.RefObject<GameBridge|null>; touch: boolean }) {
  const [near, setNear] = useState<GalleryAction|null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [card, setCard] = useState<FrameId|null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const room = zone === "gallery";

  useEffect(()=>{
    function poll(){
      const b=bridge.current;
      if (b) {setNear(galleryActionAt(b.local));setUnlocked(b.galleryUnlocked);}
    }
    poll();
    const timer=setInterval(poll,100);
    return ()=>clearInterval(timer);
  },[bridge]);
  useEffect(()=>{
    const b=bridge.current;
    if(b)b.galleryCardOpen=!!card;
    if(card)closeButton.current?.focus();
    return ()=>{if(b)b.galleryCardOpen=false;};
  },[card,bridge]);
  useEffect(()=>{if(!room)setCard(null);},[room]);

  async function interact(){
    const b=bridge.current;
    if(!b?.scene || pending.current || card || document.querySelector('[aria-label="Midnight finale"]'))return;
    const action=galleryActionAt(b.local);
    if(!action)return;
    setError("");
    if(action==="exit"){b.scene.teleport(GALLERY_DOOR.x,GALLERY_DOOR.y,"down");return;}
    if(action!=="enter"){setCard(action);return;}
    if(!b.galleryUnlocked){setError("The keepsake key unlocks at midnight.");return;}
    pending.current=true;setBusy(true);
    try {
      // A fresh authenticated server confirmation, never the animation or a client clock.
      const r=await fetch("/api/world/midnight",{cache:"no-store"});
      const state:MidnightState=await r.json();
      if(!r.ok || state.eventAt===null || state.serverNow<state.eventAt){setError("The door is still locked.");return;}
      if(galleryActionAt(b.local)!=="enter")return;
      const p=gallerySpawn(b.me.role);
      b.scene?.teleport(p.x,p.y,p.dir);
    } catch {setError("Reconnect to unlock the door.");}
    finally {pending.current=false;setBusy(false);}
  }
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==="Escape"&&card){setCard(null);return;}
      if(e.key.toLowerCase()!=="e"||e.repeat||["INPUT","TEXTAREA"].includes((document.activeElement?.tagName??"").toUpperCase()))return;
      if(card)return;
      e.preventDefault();void interact();
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  });
  if(!room && zone!=="hill" && near!=="enter")return null;
  const frame=GALLERY_FRAMES.find(f=>f.id===near);
  const buttonLabel=near==="enter"?"Enter Castle Library":near==="exit"?"Exit to Midnight Hill":frame?"Open "+frame.title:"";
  return <>
    <aside aria-label="Castle Library controls" className={`absolute left-1/2 z-20 w-[min(90vw,350px)] -translate-x-1/2 rounded-xl border border-[#e7c18e]/50 bg-[#292235]/95 px-3 py-2 text-center text-xs text-[#fff0cf] shadow-lg ${touch?"bottom-[13.4rem]":room?"bottom-16":"bottom-28"}`}>
      <p className="font-bold text-amber-200">{room?"Memory Gallery":"Castle Library · east of the hill"}</p>
      {near==="enter"&&!unlocked?<p role="status" className="mt-1">Locked until midnight · the keepsake key is waiting.</p>:
      buttonLabel?<button className="btn mt-1 min-h-10 !px-4 !py-1" disabled={busy} onClick={()=>void interact()}>{buttonLabel}{!touch&&<span aria-hidden="true" className="ml-2 text-amber-200/70">[E]</span>}</button>:
      <p className="mt-1">{room?"Walk to a frame or the south exit.":"Follow the golden path east to the castle door."}</p>}
      {room&&<p className="mt-1 text-[10px] text-amber-100/80">Cards open only for you. Exit through the south arch.</p>}
      {error&&<p role="alert" className="mt-1 text-rose-200">{error}</p>}
    </aside>
    {card&&<section role="dialog" aria-label={GALLERY_FRAMES.find(f=>f.id===card)!.title} className="absolute inset-0 z-40 grid place-items-center bg-[#171322]/60 p-4 text-center">
      <div className="w-full max-w-sm max-h-[90vh] overflow-auto rounded-2xl border border-[#cfa56c] bg-[#382a39] p-5 text-[#fff2d3] shadow-2xl">
        <PixelFrame id={card}/>
        <h2 className="mt-4 text-xl font-bold">{GALLERY_FRAMES.find(f=>f.id===card)!.title}</h2>
        <p className="mt-2 text-sm text-[#e8d3b3]">{frameDetails[card]}</p>
        <p className="mt-3 text-xs text-amber-200">Photo and caption awaiting approval.</p>
        <button ref={closeButton} className="btn mt-4 min-h-11 w-full" onClick={()=>setCard(null)}>Close frame</button>
      </div>
    </section>}
  </>;
}
