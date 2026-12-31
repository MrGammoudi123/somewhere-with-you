const {createCanvas}=require('@napi-rs/canvas')
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict')
const script=fs.readFileSync(process.argv[2]||'M015.html','utf8').split('<script>')[1].split('</script>')[0]
function run(w,h){
 const canvas=createCanvas(w,h)
 Object.assign(canvas,{clientWidth:w,clientHeight:h,dataset:{},getBoundingClientRect:()=>({left:0,top:0,width:w,height:h})})
 const items={canvas}, buttons=['hug','wave','dance','sit'].map(act=>({dataset:{act}}))
 const context=vm.createContext({document:{createElement:()=>createCanvas(1,1),querySelector:s=>items[s]??={},querySelectorAll:()=>buttons},
  ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false}),requestAnimationFrame:()=>{}})
 const exec=s=>vm.runInContext(s,context)
 exec(script)
 let now=0
 const render=t=>{exec('reset('+t+');paused=true;tick('+(now+=40)+')');return canvas.toBuffer('image/png')}
 const samples=[0,2300,3800,5400,6300,8100,10500,13000,15000]
 for(const t of samples){
  const img=render(t)
  if(process.argv[3])fs.writeFileSync(process.argv[3]+'/'+w+'-'+t+'.png',img)
  assert.ok(img.equals(render(t)))
 }
 assert.ok(!render(8010).equals(render(8200)))
 for(let i=0;i<2;i++){
  for(const el of buttons){
   render(15000);el.onclick();exec('tick('+(now+=700)+')')
   assert.equal(canvas.dataset.pose,el.dataset.act)
   if(el.dataset.act==='hug')assert.equal(Math.sign(exec('position().x')),i?-1:1)
  }
  items['#role'].onclick()
 }
 render(15000);canvas.onpointerdown({clientX:w*.9,clientY:h*.3});exec('tick('+(now+=100)+')')
 assert.equal(canvas.dataset.pose,'run')
 items['#pause'].onclick();const time=exec('ms');exec('tick('+(now+=250)+')');assert.equal(exec('ms'),time)
 items['#replay'].onclick();assert.equal(exec('ms'),0)
 console.log(w,h,'canvas and actions passed')
}
for(const [w,h] of [[320,568],[360,800],[390,844],[412,915],[844,390],[1366,768]])run(w,h-(h<490?76:w<=500?193:145))
