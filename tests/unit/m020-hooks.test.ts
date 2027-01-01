import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain build script
import { adaptCompanion, plan, sessionBypasses } from "../../scripts/apply-m020.mjs";

const edits = JSON.parse(readFileSync("scripts/m020-edits.json", "utf8")) as { file: string; before: string; after: string }[];
const companion = "const k=this.kid;\n    this.m17.light(k, now);\n";
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

describe("M020.1 post-restore adapter", () => {
  it("is already applied to this tree", () => {
    for (const [file, source] of plan(process.cwd(), edits)) if (file.startsWith("src/") && !file.includes("chapter")) expect(source).toBe(readFileSync(file, "utf8"));
  });
  it("connects the companion once and refuses an unknown shape", () => {
    const once = adaptCompanion(companion);
    expect(once).toContain("b.family.drive(k, now, holder)");
    expect(adaptCompanion(once)).toBe(once);
    expect(() => adaptCompanion("nothing")).toThrow(/anchor/);
  });
  it("anchors on a line the approved M017 hook itself injects", () => {
    expect(readFileSync("scripts/apply-m017.mjs", "utf8")).toContain("this.m17.light(k, now);");
  });
  it("changes nothing when an anchor is missing", () => {
    const root = mkdtempSync(join(tmpdir(), "m020-"));
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "src/a.ts"), "restored differently");
    expect(() => plan(root, [{ file: "src/a.ts", before: "old anchor", after: "new" }])).toThrow(/Nothing changed/);
    expect(readFileSync(join(root, "src/a.ts"), "utf8")).toBe("restored differently");
  });
  it("finds no route that reads sessions around the default-deny check", () => {
    expect(sessionBypasses(process.cwd())).toEqual([]);
  });
  it("allows the third account only into the reviewed places", () => {
    const users = walk("src").filter((f) => /\.tsx?$/.test(f) && /\bgetPlayer\b/.test(readFileSync(f, "utf8"))).sort();
    expect(users).toEqual(["src/app/api/auth/logout/route.ts", "src/app/api/me/route.ts", "src/app/api/world/family/kid/route.ts", "src/app/api/world/family/route.ts", "src/app/page.tsx", "src/lib/auth.ts"]);
  });
  it("keeps the character out of every client import", () => {
    for (const file of walk("src/m020").filter((f) => !f.includes("/kid/") && !f.endsWith(".generated.ts"))) {
      expect(readFileSync(file, "utf8")).not.toMatch(/@\/m01[67]\//);
    }
  });
});
