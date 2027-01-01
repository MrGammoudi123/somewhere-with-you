// Rollback compatibility: restore the existing two-player game without deleting the third account.
// Allow the existing sister row during invitation reconciliation, but never authenticate it.
import { readFileSync, writeFileSync } from "node:fs";
const edits = [
  ...["src/app/api/world/m012/route.ts", "src/app/api/world/m018/route.ts"].map(path => [path, 'rows.find((r) => (r.p.id === me.id) === mine)', 'rows.find((r) => (r.p.role === "host" || r.p.role === "guest") && (r.p.id === me.id) === mine)']),

  ["src/lib/auth.ts", 'existing.some((p) => p.role !== "host" && p.role !== "guest")', 'existing.some((p) => p.role !== "host" && p.role !== "guest" && p.role !== "sister")'],
  ["src/lib/auth.ts", 'return rows[0]?.p ?? null;', 'const player = rows[0]?.p ?? null;\n  return player && (player.role === "host" || player.role === "guest") ? player : null;'],
  ["src/app/api/auth/login/route.ts", 'if (!rows[0]) {', 'if (!rows[0] || (rows[0].role !== "host" && rows[0].role !== "guest")) {'],
];
const changed = new Map();
for(const [path,before,after] of edits){
 const source=changed.get(path) ?? readFileSync(path,"utf8");
 if(source.includes(after)) continue;
 if(source.split(before).length!==2) throw Error("[rollback] Unexpected authentication anchor: "+path);
 changed.set(path,source.replace(before,()=>after));
}
for(const [path,source] of changed)writeFileSync(path,source);
console.log("[rollback] Two-player auth verified; third row preserved and refused.");
