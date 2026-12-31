// Server-delivered module. No clocks, network, local storage or gameplay writes.
// All coordinates are native world pixels at the feet.
const clamp = n => Math.max(0,Math.min(1,n))
const ease = (t,a,b) => { const u=clamp((t-a)/(b-a)); return u*u*(3-2*u) }
const mix = (x,y,k) => x+(y-x)*k
const beat = (t,period) => Math.floor(t/period)%8
export const duration = 14400
export function shot(ms, reduced=false) {
  const t=Math.max(0,ms), arrive=ease(t,2700,5100), rush=ease(t,7200,9850)
  const settle=ease(t,11900,duration), close=ease(t,7600,10500)-settle
  const reveal=ease(t,1800,3400)
  const run=t>=7200 && t<9730
  return {
    y:mix(mix(-57,-32,arrive),2,rush),
    x:reduced?0:Math.sin(rush*Math.PI)*5-Math.sin(arrive*Math.PI)*3,
    zoom:reduced?1:1+.24*(ease(t,0,3500)-ease(t,5100,7800))+.34*close,
    focus:reduced?-26:-16-31*(ease(t,0,3200)-ease(t,5450,9450))+7*close,
    light:ease(t,250,2600)*(1-.6*settle), alpha:reveal,
    embrace:ease(t,9100,10200)-ease(t,12300,13700),
    bars:reduced?0:ease(t,0,850)-ease(t,12600,duration),
    pose:t<2700?'curious':t<5100?'walk':t<5900?'shy':t<7000?'wave':
      t<7200?'ready':run?'run':t<12400?'hug':t<13700?'laugh':'idle',
    reaction:t<2500?'idle':t<4600?'curious':t<6800?'wave':t<9400?'reach':
      t<12500?'hug':t<13700?'laugh':'idle'
  }
}

// Interpolate only the last small correction. Zone changes and teleports snap.
export function follower() {
  let last
  return (p,now) => {
    const dt=last?now-last.time:Infinity
    const d=last?Math.hypot(p.x-last.x,p.y-last.y):Infinity
    const k=!last||last.zone!==p.zone||d>40||dt<0||dt>240||p.contact?1:1-Math.exp(-dt/56)
    last={...p,time:now,x:mix(last?.x??p.x,p.x,k),y:mix(last?.y??p.y,p.y,k)}
    return last
  }
}

export function ensemble(art) {
  const {tones,paintHead,paintBackHair,paintTorso,paintLegs,outline,CONTOUR}=art
  const frames=new Map()
  function frame(a,pose,t,dir='down',small=true,reduced=false) {
    const side=dir==='left'||dir==='right', view=side?'side':dir
    const run=pose==='run', walk=run||pose==='walk', hug=pose==='hug'
    const sit=pose==='sit', wave=pose==='wave', shy=pose==='shy'
    const joy=pose==='laugh'||pose==='dance', ready=pose==='ready'
    const i=beat(t,run?54:walk?87:joy?110:wave?135:410)
    const blink=t%3470<103, look=pose==='curious'
    const key=[a.skin,a.hair,a.hairStyle,a.accessory,a.outfit,pose,view,small,i,blink,reduced].join('/')
    if(frames.has(key))return frames.get(key)
    const cv=document.createElement('canvas')
    cv.width=32;cv.height=36
    const c=cv.getContext('2d',{willReadFrequently:true})
    const p=tones(a), step=walk?Math.floor(i/2):-1
    const sway=[0,1,2,1,0,-1,-2,-1][i]
    const lift=reduced?0:walk?[0,0,1,1,0,0,1,1][i]*(run?2:1):joy?Math.max(0,sway):i>=4?-1:0
    const lean=side&&(run||hug||ready)?-2:0
    const pen=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(6+x,5+y,w,h)}
    const U=(color,x,y,w,h)=>pen(color,x+lean,y-lift+(sit?3:ready?2:hug?1:0),w,h)
    const H=(color,x,y,w,h)=>U(color,x+(shy?1:0),y+(shy?1:0),w,h)
    if(run&&side){
      for(const sign of [-1,1]){
        const dx=sign*sway*2, ankle=8+dx, rise=dx>0?3:Math.abs(sway)===0?1:0
        const color=sign===1?p.pants:p.pantsD
        pen(color,7,19,6,3);pen(color,8+dx/2,21,4,3)
        pen(color,ankle,23-rise,3,3);pen(p.shoe,ankle-1,25-rise,4,2)
      }
    }else paintLegs(pen,p,view,step,sit)
    paintBackHair(U,a,p,view)
    if(a.hairStyle==='long'){
      const drift=(side&&run?3:0)+(reduced?0:Math.sign(sway))
      for(const x of side?[14]:[4,14]){
        U(p.hairD,x+drift,11,3,6);U(p.hair,x+drift,12,2,4)
        U(p.hairL,x+drift,13,1,2);U(p.hairD,x+drift+1,17,1,1)
      }
    }
    paintTorso(U,p,view)
    if(small){
      // Pleated coat, ivory piping, brass clasp and contrasting cuffs.
      U(p.clothD,5,18,10,4);U(p.cloth,5,18,8,3)
      for(const x of [6,10,13])U(p.clothL,x,19,1,2)
      U('#ffe4bc',5,21,10,1)
      if(view!=='up'){U('#fff2dc',7,14,6,1);U('#ffc663',9,15,2,2);U('#fff3c8',9,15,1,1)}
    }
    paintHead(H,a,p,view,{eyes:hug?'soft':joy?'laugh':blink?'blink':look?'wide':wave?'happy':'open',
      mouth:joy?'open':look?'oh':wave?'grin':'smile',blush:hug||shy?2:1,gaze:shy?-1:0})
    const arm=(x,y,dx,dy)=>{
      U(p.clothD,x,y,3,4);U(p.cloth,x,y,2,3)
      U(p.cloth,x+Math.round(dx/2),y+Math.round(dy/2),3,3)
      U('#ffe8c5',x+dx,y+dy+1,2,2);U(p.skin,x+dx,y+dy,2,2)
    }
    if(hug||pose==='reach'){
      if(side)arm(8,15,-6,hug?0:1)
      else {arm(4,15,hug?4:-2,1);arm(13,15,hug?-3:3,1)}
    }else if(side)arm(9,15,walk?-sway*(run?2:1):wave?-3:0,wave?-2:run?2:4)
    else {
      arm(4,15,shy?3:joy?-1:0,shy?0:joy?1:4+(walk?Math.sign(sway):0))
      arm(13,15,wave?2+Math.sign(sway):shy?-2:0,wave?-3+(i%2):shy?-1:4-(walk?Math.sign(sway):0))
    }
    outline(c,0,32,36,CONTOUR)
    if(frames.size>=192)frames.delete(frames.keys().next().value)
    frames.set(key,cv)
    return cv
  }
  return (ctx,a,x,y,pose,t,dir='down',small=true,reduced=false)=>{
    const cv=frame(a,pose,Math.max(0,t),dir,small,reduced)
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(y))
    if(dir==='right')ctx.scale(-1,1)
    ctx.drawImage(cv,small?-13:-16,small?-26:-32,small?26:32,small?29:36)
    ctx.restore()
  }
}

// Shared director. The host supplies a ground plane, the original three
// appearances and an elapsed server time. No completion callbacks or timers.
export function director(art) {
  const draw=ensemble(art)
  return (c,cast,ms,ground,reduced=false,after=null)=>{
    const {width:w,height:h}=c.canvas, s=shot(ms,reduced)
    const k=Math.min(w/128,h/126)*s.zoom
    const t=reduced?0:ms/1000
    c.save();c.imageSmoothingEnabled=false
    c.translate(w/2,h*.53);c.scale(k,k);c.translate(0,-s.focus)
    ground(c,t,s)
    const glow=(x,y,r,color)=>{
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,color);g.addColorStop(1,'#ffd17f00')
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
    }
    c.save();c.globalAlpha=s.light;glow(s.x,s.y-15,44,'#ffc48199')
    for(let i=0;i<(reduced?5:24);i++){
      const f=(i*.618+t*.18)%1, a=i*2.4+t*.8
      const x=Math.round(s.x+Math.cos(a)*(8+19*f)),y=Math.round(s.y-39*f)
      c.globalAlpha=s.light*(1-f);c.fillStyle=i%2?'#fff5bd':'#ffad90'
      c.fillRect(x,y,1,2);if(i%5===0)c.fillRect(x-1,y,3,1)
    }
    c.restore()
    const actors=[]
    for(const [role,sign] of [['host',-1],['guest',1]]){
      if(!cast[role])continue
      const localHug=after?.pose==='hug'&&sign===Math.sign(after.x)
      const reply=localHug?'hug':after?.pose==='dance'?'dance':after?.pose==='wave'?'wave':s.reaction
      actors.push({a:cast[role],x:sign*(21-11*s.embrace),y:0,dir:ms<2300?'up':sign<0?'right':'left',pose:reply})
    }
    const actor=after||{x:s.x,y:s.y,pose:s.pose,dir:'down'}
    actors.push({...actor,a:cast.lead,small:true})
    actors.sort((a,b)=>a.y-b.y)
    for(const p of actors){
      c.save();if(p.small)c.globalAlpha=s.alpha
      c.fillStyle='#160e305e';c.beginPath();c.ellipse(p.x,p.y,9,2.4,0,0,7);c.fill()
      draw(c,p.a,p.x,p.y,p.pose,p.time??ms,p.dir,!!p.small,reduced)
      c.restore()
    }
    if(after?.pose==='hug'){
      const sign=Math.sign(after.x), friend=cast[sign<0?'host':'guest']
      if(friend){
        c.fillStyle=friend.outfit;c.fillRect(sign*16-3,-11,6,3)
        c.fillStyle=friend.skin;c.fillRect(sign*13-1,-11,2,2)
      }
    }
    if(s.embrace>.48){
      // Forearms cross the coat in the foreground so neither face is covered.
      for(const [role,sign] of [['host',-1],['guest',1]]){
        if(!cast[role])continue
        c.fillStyle=cast[role].outfit;c.fillRect(sign*7-3,-12,6,3)
        c.fillStyle=cast[role].skin;c.fillRect(sign*4-1,-12,2,2)
      }
    }
    if(!reduced&&ms>9700&&ms<14000){
      const u=(ms-9700)/4300
      c.globalAlpha=Math.sin(Math.PI*u)
      for(let j=0;j<38;j++){
        const a=j*Math.PI/19
        c.fillStyle=j%3?'#ffd887':'#fff1e3'
        c.fillRect(Math.round(17*Math.sin(a)**3),Math.round(-38-9*u-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)),1,1)
      }
    }
    c.restore()
    c.fillStyle='#100f23';c.fillRect(0,0,w,h*.054*s.bars);c.fillRect(0,h-h*.054*s.bars,w,h*.054*s.bars)
    return s
  }
}
