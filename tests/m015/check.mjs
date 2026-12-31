import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gated } from '../../src/m015/gate.ts'
import { shot,duration,follower } from '../../src/m015/performance.mjs'
const epoch=Date.parse('2026-12-31T23:15:00Z')
for(const role of ['host','guest',null,'other']){
 for(const offset of [-900000,-1,0,1,86400000]){
  test(String(role)+' at '+offset,async t=>{
    t.mock.method(Date,'now',()=>epoch+offset)
    let reads=0
    const r=await gated(role,async()=>{reads++;return 'asset'})
    const ok=offset>=0&&(role==='host'||role==='guest')
    assert.equal(r.status,ok?200:404)
    assert.equal(reads,Number(ok))
    assert.equal(await r.text(),ok?'asset':'')
    assert.match(r.headers.get('cache-control'),/private, no-store/)
  })
 }
}
test('scene beats, time seek and camera continuity',()=>{
 const times=[0,2800,5200,6500,7100,8000,10000,12800,duration]
 assert.deepEqual(times.map(n=>shot(n).pose),['curious','walk','shy','wave','ready','run','hug','laugh','idle'])
 assert.equal(shot(0).alpha,0)
 assert.equal(shot(duration).zoom,1)
 for(let t=0;t<duration;t+=16){
  const a=shot(t),b=shot(t+16)
  for(const k of ['zoom','alpha','light','bars','embrace'])assert.ok(Math.abs(a[k]-b[k])<.04)
  for(const k of ['x','y','focus'])assert.ok(Math.abs(a[k]-b[k])<.5)
  assert.equal(shot(t,true).zoom,1)
  assert.deepEqual(shot(epoch+t-epoch),a)
 }
})
test('follow correction, contact, zone transition, reconnect',()=>{
 const f=follower(), a={zone:'a',x:0,y:0}
 f(a,0)
 const n=f({...a,x:12},16);assert.ok(n.x>0&&n.x<12)
 assert.equal(f({...a,x:15,contact:true},32).x,15)
 assert.equal(f({...a,zone:'b'},48).x,0)
 assert.equal(f({...a,zone:'b',x:10},900).x,10)
})

import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import * as performanceArt from '../../src/m015/performance.mjs'
test('adapter joins in progress, cancels stale scenes, skips expired intros', async()=>{
 const code=stripTypeScriptTypes(readFileSync('src/m015/connect.ts','utf8')).replace(/^import .*$/gm,'')
 const {bind}=await import('data:text/javascript,'+encodeURIComponent(code))
 const calls=[]
 const mod={...performanceArt,director:()=>((_c,_cast,t)=>calls.push(shot(t))),ensemble:()=>()=>{}}
 let now=epoch-1
 const open=()=>{
  const ac=new AbortController()
  const api=bind({serverNow:()=>now},ac.signal,mod,{}, {matches:false})
  return {stop:()=>ac.abort(),render:()=>api.intro(null,{},epoch,null)}
 }
 const a=open(), b=open()
 assert.equal(a.render(),false)
 now=epoch+8100
 assert.ok(a.render());assert.ok(b.render());assert.deepEqual(calls[0],calls[1])
 a.stop();assert.equal(a.render(),false)
 now=epoch+10900
 const joined=open()
 assert.ok(joined.render());assert.ok(b.render());assert.deepEqual(calls[2],calls[3])
 assert.equal(calls[2].pose,'hug')
 now=epoch+duration
 assert.equal(joined.render(),false)
 assert.equal(open().render(),false)
})
