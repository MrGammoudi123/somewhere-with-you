// M020.1 third player. Runs after the authenticated restore and every earlier hook.
// All or nothing: a missing or ambiguous anchor stops the build and writes no file.
// Never prints restored source, never copies it into Git.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const COMPANION = "confidential/client/companion.ts";
const MARK = "/* M020 third player */";

/** Hands the real companion to the third player while she is connected. */
export function adaptCompanion(source) {
  if (source.includes(MARK)) return source;
  // M017 inserts this call after every movement decision, so her input is the last word.
  const anchor = "this.m17.light(k, now);";
  if (source.split(anchor).length !== 2) throw Error("[m020] Unexpected companion anchor");
  return MARK + "\n" + source.replace(anchor, () => `{ const third = b.family.view?.act, holder = third ? this.who(third.adult) : null;
      if (b.family.drive(k, now, holder)) { this.m17.stop(); if (third && holder) this.m17.contact(k, holder, third.adult, third.kind === "piggyback" ? "carry" : third.kind === "hands" ? "hold" : "hug"); } }
    ${anchor}`);
}

export function plan(root, edits) {
  const sources = new Map(), failed = [];
  const restored = existsSync(join(root, "confidential"));
  const read = (file) => sources.get(file) ?? readFileSync(join(root, file), "utf8");
  for (const [index, { file, before, after }] of edits.entries()) {
    const source = read(file);
    // Framed-cookie changes are solely for disposable previews. The restored production
    // release owns its existing cookie policy; never change that policy just to add a role.
    if (restored && file === "src/lib/auth.ts" && !source.includes("const framed = previewUnlocked()") &&
        (after.includes("const framed = previewUnlocked()") || after.includes('sameSite: framed ?') || after.includes("secure: framed ?"))) continue;
    if (source.includes(after)) { sources.set(file, source); continue; }
    if (source.split(before).length !== 2) { failed.push(file + "#" + index); continue; }
    sources.set(file, source.replace(before, () => after));
  }
  if (existsSync(join(root, "confidential"))) {
    sources.set(COMPANION, adaptCompanion(read(COMPANION)));
    const flag = "src/m020/chapter.ts";
    sources.set(flag, read(flag).replace("CHAPTER_PRESENT: boolean = false", "CHAPTER_PRESENT: boolean = true"));
  }
  if (failed.some(f => f.startsWith("src/lib/auth.ts#"))) {
    const auth = read("src/lib/auth.ts");
    console.log("[m020] Auth structure: " + JSON.stringify({
      functions: [...auth.matchAll(/(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/g)].map(m => m[1]),
      containsReconciliation: auth.includes("pg_advisory_xact_lock"),
      importsConfig: auth.includes("invitation-config"),
      hasExistingSelection: auth.includes("const existing"),
      hasResultReturn: auth.includes("return result;"),
      metadata: { lines: auth.split("\n").length, bytes: Buffer.byteLength(auth) }
    }));
  }
  if (failed.length) throw Error("[m020] Nothing changed. Anchors need reconciliation in: " + [...new Set(failed)].join(", "));
  return sources;
}

/** Default-deny only works if nobody looks up a session on their own. */
export function sessionBypasses(root) {
  const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])) : []);
  return ["src", "confidential"].flatMap((d) => walk(join(root, d)))
    .filter((f) => /\.tsx?$/.test(f) && !/[\\/]dist[\\/]/.test(f) && !/src[\\/]lib[\\/]auth\.ts$/.test(f) && !/src[\\/]db[\\/]/.test(f))
    .filter((f) => /\.from\(\s*sessions\s*\)|innerJoin\(\s*sessions\b/.test(readFileSync(f, "utf8")));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.env.SWY_M020_ROOT || process.cwd();
  if (process.env.VERCEL_ENV === "production" && !existsSync(join(root, COMPANION))) throw Error("[m020] Missing authenticated restore.");
  const edits = JSON.parse(readFileSync(new URL("./m020-edits.json", import.meta.url), "utf8"));
  const out = plan(root, edits);
  const bypass = sessionBypasses(root);
  if (bypass.length) throw Error("[m020] A route reads sessions directly and could admit the third account: " + bypass.join(", "));
  let count = 0;
  for (const [file, source] of out) if (readFileSync(join(root, file), "utf8") !== source) { writeFileSync(join(root, file), source); count++; }
  console.log(count ? `[m020] connected ${count} file(s).` : "[m020] already connected.");
  console.log(existsSync(join(root, "confidential")) ? "[m020] Restored companion connected." : "[m020] Public-only build; companion adapter not exercised.");
}
