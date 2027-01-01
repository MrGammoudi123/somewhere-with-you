// After `next build`: a restored release must really ship the third player inside the protected chapter,
// and the character must still be absent from public output. Never prints protected bytes.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const walk = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : []);
const leaked = [...walk(".next/static"), ...walk("public")]
  .filter((f) => /\.(js|mjs|map|html|htm|json|txt|css)$/.test(f))
  .filter((f) => /__swyKid\s*=|"m016"|'m016'|living17/.test(readFileSync(f, "utf8")));
if (leaked.length) throw Error("[m020] Character output found in public files. Build not published.");
if (!existsSync("confidential/client/companion.ts")) {
  if (process.env.VERCEL_ENV === "production") throw Error("[m020] Missing restored chapter.");
  console.log("[m020] Public-only build: companion integration NOT verified.");
  process.exit(0);
}
const bundle = "confidential/dist/chapter.js";
if (!existsSync(bundle) || !readFileSync(bundle, "utf8").includes(".family.drive(")) throw Error("[m020] The third player is not connected in the protected chapter bundle.");
console.log("[m020] Third player verified in the protected chapter bundle.");
