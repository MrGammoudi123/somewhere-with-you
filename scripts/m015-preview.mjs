// Local only. Do not put output under public/ or include this in next build.
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync,writeFileSync } from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const strip=p=>stripTypeScriptTypes(read(p)).replace(/^import .*$/gm,'').replace(/^export /gm,'')
const pixels=strip('src/game/pixels.ts')
const art=pixels.slice(0,pixels.indexOf('const BAYER'))+pixels.slice(pixels.indexOf('function outline'),pixels.indexOf('function disc'))+strip('src/game/character.ts')
const script=art+'\n'+read('src/m015/performance.mjs').replace(/^export /gm,'')+'\n'+read('tests/m015/demo.js')
writeFileSync(process.argv[2]||'M015.html',read('tests/m015/preview.html').replace('/*stage*/',()=>script))
