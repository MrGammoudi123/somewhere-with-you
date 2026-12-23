// A local, ephemeral review simulation. Never imports the database or calls an API.
import { applyAct, emptyWorld, viewFor, type Act, type Role } from "./activities";
import { applyCinema, emptyCinema, parseEnvelope, viewCinema, type CinemaCommand, type CinemaState } from "./cinema";
import { MIDNIGHT_AT, REHEARSAL_MS, type MidnightState } from "./midnight";
import { errText, T } from "@/i18n/tn";
import { LOVE_SEATS, pairAnchor, roomAt, ROOMS } from "@/game/rooms";
import type { PartnerState } from "@/game/bridge";
type Ix = { id: number; kind: string; status: string; mine: boolean; anchorX: number; anchorY: number; createdAt: number; resolvedAt: number };
const world = emptyWorld();
let eventAt: number | null = null, lit = { host: false, guest: false }, rev = 1, ix: Ix[] = [], next = 1;
let pos = { x: 440, y: 470, dir: "down", zone: "plaza", pose: "none", moving: false };
const appearance = {skin:"#f0c39a",hair:"#3b2a2a",hairStyle:"long" as const,outfit:"#e0709a"};
const frames = Object.fromEntries(["library","pizza","months"].map(id=>[id,{caption:"",photo:null as string|null}]));
let letter = "", chat: {id:number;text:string;at:number;mine:boolean}[] = [], journal: {id:number;title:string;body:string;at:number;author:string;mine:boolean}[] = [];
const json = (data:unknown,status=200) => Response.json(data,{status});

/* ---- cinema: the real rules, a synthetic partner ---- */
let screen: CinemaState = emptyCinema(), enteredAt: number | null = null, mateEmote: { emote: string; at: number } = { emote: "wave", at: 0 };
/** The synthetic partner walks in shortly after you and takes the other half of the love sofa. */
function cinemaMate(now: number, me: { x: number; y: number }) {
  const room = ROOMS["cinema-in"], mine = room.seats.find((s) => s.id === LOVE_SEATS.guest)!;
  const seat = Math.hypot(me.x - mine.x, me.y - mine.y) < 3 ? room.seats.find((s) => s.id === LOVE_SEATS.host)! : mine;
  const door = { x: room.exit.x + 12, y: room.exit.y - 4 }, lane = { x: seat.stand.x, y: room.y + 198 };
  const k = enteredAt === null ? 0 : Math.max(0, Math.min(1, (now - enteredAt - 1200) / 2200));
  if (k >= 1) return { x: seat.x, y: seat.y, dir: seat.dir, moving: false, pose: "sit" };
  const [from, to, t] = k < 0.7 ? [door, lane, k / 0.7] : [lane, seat.stand, (k - 0.7) / 0.3];
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, dir: "up" as const, moving: k > 0, pose: "none" };
}
/** Buttons in the review panel: the synthetic partner presses the shared controls. */
if (typeof window !== "undefined") window.addEventListener("swy-demo-partner", (e) => {
  const press = (e as CustomEvent<"pause" | "play" | "skip">).detail, filmId = screen.film?.id, now = Date.now();
  if (!filmId) return;
  const cmd: CinemaCommand = press === "skip" ? { type: "seek", filmId, position: (screen.playing ? screen.position + Math.max(0, now - screen.at) / 1000 : screen.position) + 30 } : { type: press, filmId };
  const out = applyCinema(screen, { cmd, cmdId: `demo-mate-${now}`, baseRev: screen.rev }, { role: "guest", now });
  if (out.ok) screen = out.state;
});
const midnight = (): MidnightState => ({mode:"rehearsal",realAt:MIDNIGHT_AT,eventAt,serverNow:Date.now(),lit:{...lit}});
export async function demoRequest(path:string,init?:RequestInit):Promise<Response>{
  const now=Date.now(), body=typeof init?.body==="string"?JSON.parse(init.body):{}, method=init?.method??"GET";
  switch(path){
    case "/api/world/midnight":
      if(method==="POST"){ if(body.action==="start") {eventAt=now+REHEARSAL_MS;lit={host:false,guest:false};} if(body.action==="light") lit={host:true,guest:true}; }
      return json(midnight());
    case "/api/world/sync": {
      pos={...pos,...body};
      const room=roomAt(pos);
      const demo:PartnerState={name:"Eya",appearance,online:true,x:pos.x+12,y:pos.y,dir:"down",moving:pos.moving,pose:pos.pose==="sit"?"sit":pos.pose.endsWith("-a")?pos.pose.slice(0,-1)+"b":"none",zone:pos.zone,emote:null,emoteAt:0};
      if(room?.id==="vista" && pos.pose==="sit"){demo.x=ROOMS.vista.seats[1].x;demo.y=ROOMS.vista.seats[1].y;}
      enteredAt = room?.id === "cinema-in" ? enteredAt ?? now : null;
      if (body.emote) mateEmote = { emote: String(body.emote), at: now + 1400 }; // reacts back, a moment later
      if (room?.id === "cinema-in" && !/-[ab]$/.test(pos.pose)) {
        Object.assign(demo, cinemaMate(now, pos));
        if (now >= mateEmote.at && mateEmote.at) Object.assign(demo, { emote: mateEmote.emote, emoteAt: mateEmote.at });
      }
      const show = body.crev === screen.rev && body.cid === screen.id ? {} : { cinema: viewCinema(screen) };
      return json({t:now,t1:now,t2:now,partner:demo, messages:chat.filter(m=>m.id>(body.sinceMsg??0)),interactions:ix.filter(i=>now-i.createdAt<60000),midnight:midnight(),rev,...(body.rev===rev?{}:{world:viewFor(world,"host")}),...show});
    }
    case "/api/world/cinema": {
      const env = parseEnvelope(body);
      if (!env) return json({ error: T.err.cinemaRequest }, 400);
      if (roomAt(pos)?.id !== "cinema-in") return json({ error: T.err.cinemaFar, code: "far" }, 409);
      const out = applyCinema(screen, env, { role: "host", now });
      screen = out.state;
      const reply = { cinema: viewCinema(screen), t1: now, t2: Date.now() };
      return out.ok ? json({ ok: true, ...reply }) : json({ error: errText(out.error), code: out.error, ...reply }, 409);
    }
    case "/api/world/interact": {
      if(body.action==="request"){const a=pairAnchor(pos);ix.push({id:next++,kind:body.kind,status:"accepted",mine:true,anchorX:a.x,anchorY:a.y,createdAt:now,resolvedAt:now});if(body.kind==="flower"){world.flowers.n++;rev++;}return json({ok:true});}
      return json({ok:true});
    }
    case "/api/world/act": {
      const act=body as Act;
      const apply=(a:Act,role:Role)=>applyAct(world,a,{role,now,near:()=>true,deckSize:T.deck.length});
      const res=apply(act,"host");
      if(!res.ok)return json({error:errText(res.error),world:viewFor(world,"host")},409);
      switch(act.type){
        case "cafe.task": if(world.cafe.step===act.step)apply({...act,side:act.side==="a"?"b":"a"},"guest");break;
        case "cafe.together":apply(act,"guest");break;
        case "garden.dig":apply({type:"garden.seed"},"guest");break;
        case "garden.water":apply(act,"guest");break;
        case "deck.answer":apply({...act,text:"Nhar behi m3a b3adhna (demo)."},"guest");break;
      }
      rev++;
      return json({ok:true,event:res.event,world:viewFor(world,"host")});
    }
    case "/api/world/chat": chat.push({id:next++,text:String(body.text??""),at:now,mine:true});return json({ok:true});
    case "/api/journal": if(method==="POST")journal.unshift({id:next++,title:String(body.title??""),body:String(body.body??""),at:now,author:"Iheb",mine:true});return json({entries:journal});
    case "/api/world/memories":
      if(method==="PUT"){if(body.id==="finale")letter=String(body.message??"");else if(body.id in frames)frames[body.id]={...frames[body.id],...(typeof body.caption==="string"?{caption:body.caption}:{}),...(body.photo!==undefined?{photo:body.photo}:{})};return json({ok:true});}
      return json({unlocked:eventAt!==null&&now>=eventAt,message:letter,frames});
    default:return json({error:"Not available in demo"},404);
  }
}
