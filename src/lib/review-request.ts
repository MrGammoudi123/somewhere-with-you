import type { GameRequest } from "./request";
import type { Appearance } from "@/db/schema";
import { MIDNIGHT_AT, REHEARSAL_MS } from "./midnight";
import { GALLERY_DOOR, gallerySpawn, inGallery } from "@/game/gallery";
import { QUESTIONS } from "@/game/questions";

/** A visual review fixture, not multiplayer or server acceptance. No fetch, DB, cookies or storage. */
export function createReviewRequest(partner: { name: string; appearance: Appearance }): GameRequest {
  let eventAt: number | null = null;
  const journal: { id: number; title: string; body: string; at: number; author: string; mine: boolean }[] = [];
  const json = (value: unknown, status = 200) => Response.json(value, { status });
  const now = () => Date.now();
  const state = () => ({ mode: "rehearsal", realAt: MIDNIGHT_AT, eventAt, serverNow: now(), lit: { host: false, guest: false } });
  return async (route, init) => {
    const method = init?.method ?? "GET";
    let body: Record<string, unknown> = {};
    try { if(typeof init?.body === "string") body = JSON.parse(init.body); } catch { return json({error:"Invalid demo request"},400); }
    if (!body || typeof body !== "object") return json({error:"Invalid demo request"},400);
    if (route === "/api/world/midnight") {
      if(method === "GET") return json(state());
      if(method === "POST" && body.action === "start") { eventAt ??= now() + REHEARSAL_MS; return json(state()); }
      return json({error:"This visual preview starts at Midnight Hill."},409);
    }
    if (route === "/api/world/sync" && method === "POST") {
      const x = Number(body.x), y = Number(body.y);
      const gallery = Number.isFinite(x) && Number.isFinite(y) && inGallery({x,y});
      const unlocked = eventAt !== null && now() >= eventAt;
      const partnerPos = gallery && unlocked ? gallerySpawn("guest") : {x:GALLERY_DOOR.x - 17,y:GALLERY_DOOR.y,dir:"up"};
      return json({t:now(), partner:{...partner,...partnerPos,online:true,moving:false,pose:"none",zone:gallery && unlocked?"gallery":"hill",emote:null,emoteAt:0},messages:[],interactions:[],correction:gallery&&!unlocked?{...GALLERY_DOOR,dir:"down"}:null,coop:{t:now(),garden:{stage:0,mine:false,partner:false},coffee:{count:0,mine:false,partner:false},question:{index:0,total:QUESTIONS.length,text:QUESTIONS[0],mine:null,partner:null,revealed:false}}});
    }
    if (route === "/api/journal") {
      if(method === "GET") return json({entries:journal});
      if(method === "POST" && typeof body.title === "string" && typeof body.body === "string") {journal.unshift({id:journal.length+1,title:body.title.slice(0,80),body:body.body.slice(0,2000),at:now(),author:"Demo Host",mine:true});return json({ok:true});}
    }
    if (route === "/api/world/chat" && method === "POST") return json({ok:true});
    // All other requests fail closed; there is no escape hatch to the live API.
    return json({error:"Demo only: review the midnight finale and library."},403);
  };
}
