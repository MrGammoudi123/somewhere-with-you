import { createDecipheriv } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
if (process.env.VERCEL_ENV === 'production' || process.env.CONTEXT === 'production') throw new Error('M014 candidate is preview-only.');
if (process.env.SWY_VISUAL_PREVIEW !== 'true' && process.env.CONTEXT !== 'deploy-preview') throw new Error('M014 visual preview flag missing.');
const key = Buffer.from(process.env.SWY_M014_PREVIEW_KEY || '', 'base64');
if (key.length !== 32) throw new Error('M014 preview key missing.');
const b = JSON.parse(readFileSync('release/m014.preview.sealed.json','utf8'));
const d = createDecipheriv('aes-256-gcm',key,Buffer.from(b.iv,'base64'));
d.setAuthTag(Buffer.from(b.tag,'base64'));
const files = JSON.parse(gunzipSync(Buffer.concat([d.update(Buffer.from(b.payload,'base64')), d.final()])).toString('utf8'));
for (const [p,v] of Object.entries(files)) {
  if (!/^(?:src\/|docs\/|tests\/|CHANGELOG\.md$)/.test(p) || relative(process.cwd(),resolve(p))!==p || p.split('/').includes('..')) throw new Error('Invalid preview source path');
  mkdirSync(dirname(p),{recursive:true}); writeFileSync(p,Buffer.from(v,'base64'));
}
console.log('[m014] isolated preview restored ('+Object.keys(files).length+' files).');
