const $=s=>document.querySelector(s), canvasEl=$('canvas'), ctx=canvasEl.getContext('2d')
const cast={
 host:{skin:'#e7a57a',hair:'#342037',hairStyle:'short',outfit:'#438497',accessory:'scarf'},
 guest:{skin:'#f6be98',hair:'#573040',hairStyle:'long',outfit:'#b66588',accessory:'jasmine'},
 lead:{skin:'#f5b991',hair:'#5b3042',hairStyle:'long',outfit:'#d5576f',accessory:'jasmine'}
}
const scene=director({paintHead,paintTorso,paintLegs,paintBackHair,tones,outline,CONTOUR})
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const bg=document.createElement('canvas');bg.width=900;bg.height=600
const b=bg.getContext('2d');b.translate(450,300)
let seed=231
const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
const box=(color,x,y,w,h)=>R(b,color,x,y,w,h)
function oval(col,x,y,w,h){
 for(let i=-h;i<=h;i++){
   const d=Math.round(w*Math.sqrt(1-i*i/(h*h)))
   box(col,x-d,y+i,2*d+1,1)
 }
}
const sky=b.createLinearGradient(0,-160,0,-42)
sky.addColorStop(0,'#111331');sky.addColorStop(.55,'#363661');sky.addColorStop(1,'#bc718b')
box(sky,-450,-300,900,600)
for(let i=0;i<2000;i++)box(i%3?'#e6b6af':'#fff4ba',rnd()*900-450,-300+rnd()*245,1,1)
for(let i=7;i>0;i--)oval('#ffc8800b',-28,-94,12+i*3,12+i*3)
oval('#ffdb9e',-28,-94,12,12);oval('#fff1cc',-29,-95,11,11)
for(let j=0;j<3;j++)for(let x=-450;x<450;x++){
 const h=14-j*4+7*Math.cos(x/21+j)+5*Math.cos(x/11)+rnd()*3
 box(['#735079','#503d68','#302e55'][j],x,-50-h,1,40)
}
box('#414674',-450,-51,900,55)
for(let i=0;i<3400;i++){
 const x=rnd()*900-450
 box(Math.abs(x+28)<rnd()*20?'#ecad92':'#60608a',x,-51+rnd()*48,1+rnd()*6,1)
}
for(let i=0;i<180;i++)oval('#173342',rnd()*900-450,-23+rnd()*14,16,9)
box('#24404b',-450,-18,900,330)
for(let i=0;i<18000;i++)box(i%2?'#32545b':'#1b3544',rnd()*900-450,-21+rnd()*321,2,1)
for(let y=-61;y<300;y+=5){
 const width=8+Math.min(23,(y+61)*.29)
 for(let x=-width;x<width;x+=9){
   box('#43394e',x,y,9,5);box(rnd()<.5?'#776074':'#6a5a70',x,y,8,4);box('#997784',x,y,5,1);if(rnd()<.15)box('#e29b90',x+4,y+1,2,1)
 }
}
for(const sign of [-1,1]){
 for(let j=0;j<4;j++){
   const x=sign*(22+j*14),y=-44+j*26
   box('#271f38',x-1,y-16,3,17);box('#382537',x-4,y-20,9,10)
   box('#ef9852',x-3,y-18,7,7);box('#ffefb0',x-2,y-18,5,6)
   box('#271f38',x-5,y-20,11,2);box('#271f38',x-2,y-22,5,2)
 }
 for(const x0 of [69,90,123,160,194,240,302]){
   const x=sign*x0
   for(let i=0;i<90;i++)box('#241e39',x+sign*6*Math.sin(i/21),8-i,10,1)
   for(let i=0;i<36;i++){
     const a=x+rnd()*64-32,d=-76+rnd()*42-21
     oval('#252440',a,d,15,10);oval('#533150',a,d-4,14,8)
     for(let j=0;j<35;j++)box(j%4?'#864565':'#d67b8a',a+rnd()*23-12,d+rnd()*10-10,2,2)
   }
 }
 for(let i=0;i<900;i++){
   const y=rnd()*145-18,x=sign*(31+Math.max(0,y)*.07+rnd()*110)
   box('#508475',x,y,1,4);box(['#ec978a','#e7b465','#9482bb','#42746a'][i%4],x-1,y,3,2)
 }
}
function ground(c,t,s){
 c.drawImage(bg,-450,-300)
 for(const sign of [-1,1])for(let j=0;j<4;j++){
   const x=sign*(22+j*14),y=-59+j*26
   const glow=c.createRadialGradient(x,y,1,x,y,16+2*Math.sin(t*3+j))
   glow.addColorStop(0,'#ffae54aa');glow.addColorStop(1,'#ff9a3400')
   c.fillStyle=glow;c.fillRect(x-20,y-20,40,40)
 }
 for(let i=0;i<56;i++){
   const x=i*71%210-105+6*Math.sin(t+i),y=(i*19+t*8)%170-115
   R(c,i%3?'#ffad9f':'#ffe798',x,y,2,1)
 }
}
let ms=0,paused=false,role='guest',action=null,prev=0,point={x:0,y:2}
const slider=$('input')
function reset(value=0){
 ms=value;action=null;point={x:0,y:2};paused=false;$('#pause').textContent='Pause'
}
function start(kind,x,y){
 const from=position()||point
 ms=Math.max(ms,duration);paused=false;$('#pause').textContent='Pause'
 const dist=Math.hypot(x-from.x,y-from.y)
 action={kind,x,y,from,at:ms,len:dist/(dist>32?.055:.034),run:dist>32}
}
function position(){
 if(!action)return null
 const {kind,x,y,from,at,len,run}=action,dt=ms-at
 const u=len?clamp(dt/len):1,move=u<1
 const dir=Math.abs(x-from.x)>Math.abs(y-from.y)?x>from.x?'right':'left':y>from.y?'down':'up'
 const active=dt-len<({hug:2700,wave:1900,dance:3800,sit:Infinity}[kind]||0)
 return {x:mix(from.x,x,u),y:mix(from.y,y,u),dir:move?dir:active&&kind==='hug'?x>0?'right':'left':'down',
 pose:move?run?'run':'walk':active?kind:'idle',time:move?dt:dt-len}
}
$('#role').onclick=()=>{role=role==='host'?'guest':'host';$('#role').textContent='Play as '+(role==='host'?'Iheb':'Eya')}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'Resume':'Pause'}
$('#replay').onclick=()=>reset()
slider.oninput=()=>reset(+slider.value)
for(const el of document.querySelectorAll('[data-act]'))el.onclick=()=>{
 const kind=el.dataset.act
 start(kind,kind==='hug'?(role==='host'?-13:13):0,kind==='sit'?12:2)
}
canvasEl.onpointerdown=e=>{
 const r=canvasEl.getBoundingClientRect(),k=Math.min(r.width/128,r.height/126)
 let x=Math.max(-49,Math.min(49,(e.clientX-r.left-r.width/2)/k))
 const y=Math.max(-43,Math.min(17,(e.clientY-r.top-r.height*.53)/k-16))
 if(Math.abs(y)<12&&Math.abs(Math.abs(x)-21)<12)x=Math.sign(x)*8
 start('idle',x,y)
}
function resize(){
 const w=canvasEl.clientWidth,h=canvasEl.clientHeight,k=Math.max(1,Math.min(w/160,h/150))
 canvasEl.width=Math.round(w/k);canvasEl.height=Math.round(h/k)
}
new ResizeObserver(resize).observe(canvasEl);resize()
function tick(now){
 requestAnimationFrame(tick)
 if(now-prev<30)return
 if(prev&&!paused)ms+=now-prev
 prev=now
 const actor=position()
 const s=scene(ctx,cast,ms,ground,reduced,actor)
 const caption=actor?.pose==='hug'?'N7ebbek barcha!':actor?.pose==='wave'?'Aslema!':
 ms<5100?'':ms<7100?'Aslema…':ms<10000?'':ms<13400?'Twa7achtkom barcha!':ms>15000&&!actor?'Tap the path to move':''
 if($('#caption').textContent!==caption)$('#caption').textContent=caption
 slider.value=Math.min(ms,duration)
 canvasEl.dataset.pose=actor?.pose||s.pose
}
requestAnimationFrame(tick)
