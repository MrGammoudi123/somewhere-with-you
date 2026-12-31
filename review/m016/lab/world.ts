// Separate rehearsal entry. No GameView, network client, release or storage hooks.
import type Phaser from "phaser";
import {createGame} from "@/game/createGame";
import {GameBridge,type Dir} from "@/game/bridge";
import {blocked,nearestFree,type Point} from "@/game/rooms";
import {walkPath} from "@/game/reaction-plan";
import {DEMO} from "@/lib/demo-request";
import * as original from "../original-painter";
import * as previous from "../m015-integrated-painter";
import {kidTexture,type Growth} from "./painter";
import {actions,legacy,sample,type Action} from "./motion";

const looks={host:DEMO.host.appearance,guest:DEMO.guest.appearance};
const growth:Growth={months:7,years:0,rest:7,stage:0,legs:3,torso:6,hair:0,speed:32,season:"winter"};
const here=nearestFree({x:472,y:128});
const spot=(dx:number,dy:number)=>nearestFree({x:here.x+dx,y:here.y+dy});
const bridge=new GameBridge({...DEMO.host,id:1,role:"host"},{...spot(-22,0),dir:"down"},"hill");
bridge.partner={...DEMO.guest,...spot(22,0),dir:"down",online:true,zone:"hill",moving:false,pose:"none",emote:null,emoteAt:0};
bridge.hourOverride=15;
bridge.uiOpen=true;
const el=(id:string)=>document.getElementById(id)!;
const game=createGame(el("world"),bridge);
const select=document.querySelector("select")!;
for(const name of actions)select.add(new Option(name,name));
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
function mount(scene:Phaser.Scene){
  const cam=scene.cameras.main;
  cam.stopFollow();
  let close=false,version=2,paused=false,dir:Dir="down",action:Action="Idle",elapsed=0;
  const home=spot(0,6);
  let p={...home},path:Point[]=[],tour=false,clock=0,leg=-1;
  const sleeve=scene.add.graphics().setDepth(155);
  // The world normally hides the local name only. Keep the partner label
  // out of the comparison controls on short landscape screens.
  let nameLabel:Phaser.GameObjects.Text|undefined;
  const shadow=scene.add.ellipse(p.x,p.y,13,4,0x31213b,.29);
  const child=scene.add.image(p.x,p.y,kidTexture(scene,looks,growth,"stand","down").key).setOrigin(.5,1);
  const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>("header button")).slice(0,3);
  buttons.forEach((button,i)=>button.onclick=()=>{
    version=i;buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
  });
  const face=(d:Dir)=>{
    if(dir===d)return;
    dir=d;el("face").textContent=({down:"Front",left:"Left",up:"Back",right:"Right"})[dir];
  };
  const set=(a:Action)=>{action=a;select.value=a;elapsed=0;};
  const play=()=>{paused=false;el("pause").textContent="Pause";};
  const reset=()=>{path=[];p={...home};face("down");tour=false;play();};
  function choose(a:Action){
    reset();set(a);
    if(a==="Hug"){p=spot(11,3);face("right");}
    if(a==="Carried"){p=spot(-8,4);}
  }
  select.onchange=()=>choose(select.value as Action);
  el("hug").onclick=()=>choose("Hug");
  el("wave").onclick=()=>choose("Wave");
  el("pause").onclick=()=>{paused=!paused;el("pause").textContent=paused?"Play":"Pause";};
  el("face").onclick=()=>{tour=false;path=[];face(({down:"left",left:"up",up:"right",right:"down"} as const)[dir]);};
  el("zoom").onclick=()=>{close=!close;el("zoom").textContent=close?"Normal":"Close";};
  el("light").onclick=()=>{bridge.hourOverride=bridge.hourOverride===15?18.5:15;el("light").textContent=bridge.hourOverride===15?"Dusk":"Day";};
  el("replay").onclick=()=>{reset();tour=true;clock=0;leg=-1;};
  const contact=(q:Point)=>Math.abs(q.x-here.x-11)<1&&Math.abs(q.y-here.y-3)<1;
  const nearAdult=(q:Point)=>[bridge.local,bridge.partner!].some(a=>Math.abs(q.x-a.x)<13&&Math.abs(q.y-a.y)<16);
  function go(target:Point){
    const route=walkPath(p,target);
    if(!route||nearAdult(target)&&!(tour&&contact(target)))return;
    path=route.slice(1);
    set(Math.hypot(target.x-p.x,target.y-p.y)>24?"Run":"Walk");
  }
  scene.input.on("pointerdown",(pointer:Phaser.Input.Pointer)=>{
    const q=cam.getWorldPoint(pointer.x,pointer.y);
    if(Math.abs(q.x-here.x)>78||Math.abs(q.y-here.y)>62||blocked(q))return;
    tour=false;play();go(q);
  });
  const sequence:[number,Action,number?,number?][]=[
    [0,"Idle"],[1100,"Curious"],[1900,"Wave"],[3200,"Walk",-7,21],
    [4450,"Run",32,23],[5400,"Run",3,23],[6100,"Walk",0,6],[6950,"Shy"],[7950,"Clap"],
    [9200,"Jump"],[10000,"Walk",11,3],[10500,"Hug"],[12400,"Walk",0,6],[13000,"Laugh"],[14200,"Idle"]
  ];
  scene.events.on("postupdate",(_t:number,delta:number)=>{
    const dt=paused?0:Math.min(100,delta);
    elapsed+=dt;
    if(tour){
      clock+=dt;
      if(leg+1<sequence.length&&clock>=sequence[leg+1][0]){
        const [,a,x,y]=sequence[++leg];path=[];face("down");set(a);
        if(x!==undefined)go(spot(x,y!));
        else if(a==="Hug"){p=spot(11,3);face("right");}
        else if(a==="Laugh")p={...home};
        if(leg===sequence.length-1)tour=false;
      }
    }
    if(path.length&&dt){
      const to=path[0],dx=to.x-p.x,dy=to.y-p.y,d=Math.hypot(dx,dy);
      const u=Math.min(1,dt*growth.speed*(action==="Run"?1.8:1)/1000/Math.max(.01,d));
      const q={x:p.x+dx*u,y:p.y+dy*u};
      if(blocked(q)||nearAdult(q)&&!(tour&&(contact(path[path.length-1])||nearAdult(p))))path=[];
      else{
        p=q;face(Math.abs(dx)>Math.abs(dy)?dx>0?"right":"left":dy>0?"down":"up");
        if(u===1)path.shift();
      }
      if(!path.length)set("Idle");
    }
    const normal=Math.max(2,Math.min(4,Math.floor(Math.min(cam.width/300,cam.height/190))));
    const zoom=close?Math.max(4,Math.min(9,Math.floor(Math.min(cam.width/72,cam.height/64)))):normal;
    if(cam.zoom!==zoom)cam.setZoom(zoom);
    cam.centerOn(here.x,here.y-8);
    if(close&&cam.height<480){
      nameLabel??=scene.children.list.find(o=>o.type==="Text"&&(o as Phaser.GameObjects.Text).text===DEMO.guest.name) as Phaser.GameObjects.Text|undefined;
      nameLabel?.setVisible(false);
    }
    const frame=sample(action,elapsed,reduced.matches);
    const tex=version===2?kidTexture(scene,looks,growth,frame,dir):
      (version?previous:original).kidTexture(scene,looks,growth,legacy(frame),dir);
    child.setTexture(tex.key).setFlipX(tex.flip).setPosition(Math.round(p.x),Math.round(p.y)-(action==="Carried"?6:0)).setDepth(p.y+.2);
    sleeve.clear();
    if((action==="Hug"&&dir==="right")||action==="Carried"){
      const carry=action==="Carried";
      const ax=here.x+(carry?-15:16),ay=here.y-(carry?11:10);
      const person=carry?looks.host:looks.guest;
      sleeve.fillStyle(parseInt(person.outfit.slice(1),16)).fillRect(ax-2,ay,5,3);
      sleeve.fillStyle(parseInt(person.skin.slice(1),16)).fillRect(ax+(carry?2:-4),ay+1,3,2);
    }
    shadow.setPosition(Math.round(p.x),Math.round(p.y)-1).setDepth(p.y-1).setVisible(action!=="Carried");
    if(el("world").dataset.frame!==frame)el("world").dataset.frame=frame;
    const position=[Math.round(p.x),Math.round(p.y),zoom].join(",");
    if(el("world").dataset.position!==position)el("world").dataset.position=position;
  });
}
function ready(){
  const scene=game.scene?.getScene("world");
  if(scene&&bridge.scene)mount(scene);else requestAnimationFrame(ready);
}
requestAnimationFrame(ready);
