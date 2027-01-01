// Narrow public bookshop hotfix, reapplied after the existing protected release restoration.
import { readFileSync, writeFileSync } from "node:fs";
const edits = JSON.parse(readFileSync(new URL("./m019-bookshop-edits.json", import.meta.url), "utf8"));
const sources = new Map();
for (const { file, before, after } of edits) {
  const source = sources.get(file) ?? readFileSync(file, "utf8");
  if (source.includes(after)) continue;
  if (source.split(before).length !== 2) throw Error("[M019 bookshop] Unexpected anchor: " + file);
  sources.set(file, source.replace(before, () => after));
}
for (const [file, source] of sources) writeFileSync(file, source);
console.log("[M019 bookshop] applied to", sources.size, "files");
