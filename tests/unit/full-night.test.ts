import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoServer } from "@/lib/demo-request";
import { MIDNIGHT_AT } from "@/lib/midnight";

describe("full-night rehearsal", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it("runs the real Tunis calendar from 23:57, shares it, and restores the same deadline", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-30T19:00:00Z"));
    const values = new Map<string, string>();
    const win = { location: { search: "?mid=full-night&run=test" }, addEventListener: () => {} };
    vi.stubGlobal("window", win);
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v) });
    const server = new DemoServer(true);
    const midnight = (s: DemoServer, r: "host" | "guest" = "host") => s.request(r, "/api/world/midnight").then(x => x.json());
    const view = (s: DemoServer) => s.request("guest", "/api/world/m014").then(x => x.json());
    expect(await midnight(server)).toMatchObject({ eventAt: MIDNIGHT_AT, serverNow: MIDNIGHT_AT - 180000 });
    expect(await midnight(server,"guest")).toMatchObject({ eventAt: MIDNIGHT_AT, serverNow: MIDNIGHT_AT - 180000 });
    expect(await view(server)).toMatchObject({ open: false, capsule: [] });
    vi.advanceTimersByTime(179999);
    expect((await view(server)).open).toBe(false);
    const reloaded = new DemoServer(true);
    expect(await midnight(reloaded)).toMatchObject({ eventAt: MIDNIGHT_AT, serverNow: MIDNIGHT_AT - 1 });
    vi.advanceTimersByTime(1);
    const opened = await view(reloaded);
    expect(opened.open).toBe(true);
    expect(opened.capsule.find((x: {id: string}) => x.id === "newyear")).toMatchObject({ released: true, text: "Happy New Year! (Demo)" });
    expect(opened.capsule.find((x: {id: string}) => x.id === "valentine")).toMatchObject({ released: false, text: "" });
    win.location.search = "?mid=full-night&run=fresh";
    expect(await midnight(new DemoServer(true))).toMatchObject({eventAt:MIDNIGHT_AT,serverNow:MIDNIGHT_AT-180000});
  });
});
