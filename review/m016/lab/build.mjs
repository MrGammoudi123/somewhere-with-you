import {build} from "esbuild";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
const e=process.env;
if(e.VERCEL_ENV==="production"||e.CONTEXT==="production"||e.SWY_VISUAL_PREVIEW!=="true")throw Error("Only for isolated visual review");
const root=fileURLToPath(new URL(".",import.meta.url));
const result=await build({entryPoints:[root+"world.ts"],bundle:true,write:false,minify:true,metafile:true,
  define:{"process.env.SWY_REVIEW_BUILD":"false","process.env.NODE_ENV":'"production"'},
  plugins:[{name:"separate-reference-textures",setup(b){
    b.onLoad({filter:/m015-integrated-painter\.ts$/},({path})=>({
      contents:readFileSync(path,"utf8").replace("k9-","m015-review-"),loader:"ts"}));
  }}]});
if(Object.keys(result.metafile.inputs).some(p=>/src\/(db|app\/api)|confidential|m014\/content/.test(p)))throw Error("Unexpected private dependency");
const out="m016-out/rehearsal-preview";
mkdirSync(out,{recursive:true});
const html=readFileSync(root+"index.html","utf8").replace("/*bundle*/",()=>result.outputFiles[0].text.replace(/<\/script/gi,"<\\/script"));
writeFileSync(out+"/index.html",html);
writeFileSync("m016-out/index.html",'<meta http-equiv="refresh" content="0;url=./rehearsal-preview/">');
