// Preview-only build smoke test. No PostgreSQL, no live API calls, no real data.
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { chromium }=require(process.env.SWY_PLAYWRIGHT_MODULE || 'playwright');
import assert from 'node:assert/strict';
const base=process.env.SWY_REVIEW_URL||'http://127.0.0.1:3320';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWY_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1100,height:750}});
 const calls=[], errors=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))calls.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/rehearsal-preview');await page.locator('canvas').waitFor();
 await page.getByText(/Locked until midnight/).waitFor();
 for (const label of ['Hug','Hold hands','Sit']) await page.getByRole('button',{name:label,exact:true}).waitFor();
 await page.getByRole('button',{name:'Menu'}).click();
 for (const label of ['Shared journal','Change my look','Chat history','Sound: On','Leave for now']) await page.getByRole('button',{name:new RegExp(label)}).waitFor();
 await page.getByRole('button',{name:'Menu'}).click();
 await page.getByText('Fi 3am jdid tbeddel s-sma.',{exact:true}).waitFor();
 console.log('PASS English reactions/menu and Tunisian world commentary');
 await page.getByRole('button',{name:'Start rehearsal'}).click();
 await page.getByLabel('Shared countdown').waitFor();
 assert.equal(await page.getByRole('button',{name:/Enter Castle Library/}).count(),0);
 console.log('PASS preview starts without DB; room locked before countdown');
 await page.getByRole('dialog',{name:'Midnight finale'}).waitFor({timeout:75000});
 await page.getByText('3am jdid m3a b3adhna!',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Return to island'}).click();
 await page.getByRole('button',{name:/Enter Castle Library/}).click();
 await page.getByText('Memory Gallery',{exact:true}).waitFor();
 assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
 console.log('PASS countdown, fireworks, gallery, zero live API requests and zero page errors');
 await page.reload();await page.getByRole('button',{name:'Start rehearsal'}).waitFor();
 console.log('PASS refresh resets preview');
}finally{await browser.close();}
