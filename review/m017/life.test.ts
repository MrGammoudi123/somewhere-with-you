import {it,expect,describe} from "vitest";
import {Life,choices,distance,type Person} from "./life";
import {START,UNLOCK,advance,released} from "./time";
import {blocked,nearestFree} from "@/game/rooms";
const me:Person={x:454,y:128,dir:"down",moving:false,pose:"none"};
const mate={...me,x:488,y:132};
describe("rehearsal",()=>{
 it("matches Tunis +01 and fails closed",()=>{
  expect(UNLOCK).toBe(Date.parse("2026-12-31T23:15:00Z"));
  for(const t of [NaN,Infinity,-Infinity,UNLOCK-1,START])expect(released(t)).toBe(false);
  expect(released(UNLOCK)).toBe(true);
  expect(advance(START,180000,false)).toBe(UNLOCK);
  expect(advance(START,6001,true)).toBe(UNLOCK+1);
 });
 for(const [name,a,b] of [["solo",me,undefined],["first",me,mate],["second",mate,me]] as const){
  it(name+" actions and feet",()=>{
   for(const choice of choices){
    const child=new Life({x:472,y:134});child.select(choice,a,b);
    const frames=new Set();
    for(let n=0;n<100;n++){
      const prev=child.p;
      const {frame}=child.tick(50,a,b);
      frames.add(frame);
      expect(blocked(child.p)).toBe(false);
      expect(distance(child.p,prev)).toBeLessThan(6);
    }
    if(choice==="Nap")expect(frames.has("sleep")).toBe(true);
    if(choice==="Carry")expect(frames.has("carried")).toBe(true);
    if(choice==="Hug")expect(frames.has("hug")).toBe(true);
    if(choice==="Peekaboo")expect(frames.has("shy")).toBe(true);
   }
  });
 }
 it("walks a winding approach through the actual hill path",()=>{
  const l=new Life({x:472,y:134});
  let a={...me};
  for(let n=0;n<220;n++){
   a={...a,...nearestFree({x:472+Math.sin(n/21)*14,y:128+n}),moving:true};
   l.tick(40,a);
   expect(blocked(l.p)).toBe(false);
  }
  expect(distance(l.p,a)).toBeLessThan(42);
 });
 it("notices an island feature, then comes back",()=>{
  const l=new Life({x:472,y:134});
  for(let i=0;i<120;i++)l.tick(50,me,mate);
  expect(l.mode).toBe("Explore");expect(l.focus).not.toBe("");
  for(let i=0;i<155;i++)l.tick(50,me,mate);
  expect(l.mode).toBe("Follow");
 });
});
