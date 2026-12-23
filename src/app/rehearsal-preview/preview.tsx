"use client";
import { useEffect, useState } from "react";
import GameView, { type Info } from "@/components/GameView";
import { GALLERY_DOOR } from "@/game/gallery";
import { ROOMS } from "@/game/rooms";
const points = {
  island:{x:440,y:470},
  cafe:{x:ROOMS["cafe-in"].x+126,y:102},
  garden:{x:240,y:164},
  home:{x:ROOMS["home-in"].x+38,y:88},
  pier:{x:ROOMS.vista.x+240,y:420},
  midnight:GALLERY_DOOR
};
type Place = keyof typeof points;
const labels:Record<Place,string>={island:"Island",cafe:"Café",garden:"Garden",home:"Home",pier:"Stars",midnight:"Midnight"};
export default function RehearsalPreview(){
 const [place,setPlace]=useState<Place|null>(null);
 useEffect(()=>{const raw=new URLSearchParams(location.search).get("place");setPlace(raw&&raw in points?raw as Place:"island");},[]);
 if(!place)return null;
 const info:Info={me:{id:1,role:"host",name:"Demo Iheb",onboarded:true,appearance:{skin:"#f0c39a",hair:"#3b2a2a",hairStyle:"short",outfit:"#4f7cd9"}},partner:{name:"Demo Eya",role:"guest",appearance:{skin:"#f0c39a",hair:"#3b2a2a",hairStyle:"long",outfit:"#e0709a"}},position:{...points[place],dir:"up"}};
 return <><GameView info={info} onLogout={()=>location.reload()} onEditLook={()=>{}}/>
 <details className="fixed bottom-14 left-2 z-50 max-w-[calc(100vw-16px)] rounded bg-[#28204b] p-2 text-xs text-white shadow-lg sm:bottom-16"><summary className="cursor-pointer">Review map · Demo only</summary><nav className="flex flex-wrap gap-1 pt-2">{(Object.keys(points) as Place[]).map(p=><a key={p} className="rounded bg-[#574580] px-2 py-1" href={`?place=${p}${p==="midnight"||p==="pier"?"&hour=22":""}`}>{labels[p]}</a>)}</nav><p className="mt-2">Simulated partner · no accounts or real saved data. Refresh resets demo.</p></details>
 </>;
}
