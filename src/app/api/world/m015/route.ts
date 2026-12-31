import { readFile } from "node:fs/promises";
import path from "node:path";
import { getMe } from "@/lib/auth";
import { available, gated } from "@/m015/gate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const me = available() ? await getMe() : null;
  return gated(me?.role, () =>
    readFile(path.join(process.cwd(), "src/m015/performance.mjs"), "utf8"));
}
