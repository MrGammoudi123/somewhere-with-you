import { describe, expect, it } from "vitest";
import { apply, ASK_TTL_MS, emptyFamily, parseCommand, tend, type Facts } from "@/m020/shared";
import { readSisterConfig, previewUnlocked } from "@/m020/server/config";
import { childReleased, facts, heldAt, rejoinSpot, viewFamily, type Both } from "@/m020/server/family";
import { FamilyLink, type DrivenBody } from "@/m020/link";
import { RELEASE } from "@/manual/release";

const f = (patch: Partial<Facts> = {}): Facts => ({ now: 1000, childOnline: true, online: { host: true, guest: true }, near: { host: true, guest: true }, away: { host: false, guest: false }, ...patch });
const ask = { type: "ask", id: "abcdef-1", kind: "hug" } as const;

describe("M020.1 family rules", () => {
  it("needs the other person's yes, from the right person", () => {
    const a = apply(emptyFamily(), ask, "host", f());
    expect(a.ok && a.state.ask).toMatchObject({ by: "adult", adult: "host" });
    const yes = { type: "answer", id: ask.id, accept: true } as const;
    expect(apply(a.state, yes, "host", f()).ok).toBe(false);
    expect(apply(a.state, yes, "guest", f()).ok).toBe(false);
    const done = apply(a.state, yes, "sister", f());
    expect(done.state.act).toMatchObject({ kind: "hug", adult: "host" });
  });
  it("lets the child ask one adult, and only that adult answer", () => {
    const a = apply(emptyFamily(), { ...ask, adult: "guest" }, "sister", f());
    expect(apply(a.state, { type: "answer", id: ask.id, accept: true }, "host", f()).ok).toBe(false);
    expect(apply(a.state, { type: "answer", id: ask.id, accept: true }, "guest", f()).state.act?.adult).toBe("guest");
  });
  it("ignores a spoofed adult in an adult's request", () => {
    expect(apply(emptyFamily(), { ...ask, adult: "guest" }, "host", f()).state.ask?.adult).toBe("host");
  });
  it("refuses far, private and offline requests", () => {
    expect(apply(emptyFamily(), ask, "host", f({ near: { host: false, guest: true } }))).toMatchObject({ ok: false, code: "far" });
    expect(apply(emptyFamily(), ask, "host", f({ away: { host: true, guest: false } }))).toMatchObject({ ok: false, code: "offline" });
    expect(apply(emptyFamily(), ask, "host", f({ childOnline: false }))).toMatchObject({ ok: false, code: "offline" });
  });
  it("is idempotent, single and expiring", () => {
    const a = apply(emptyFamily(), ask, "host", f()).state;
    expect(apply(a, ask, "host", f()).state).toBe(a);
    expect(apply(a, { ...ask, id: "abcdef-2" }, "guest", f())).toMatchObject({ ok: false, code: "busy" });
    expect(tend(a, f({ now: 1000 + ASK_TTL_MS })).ask).toBeNull();
  });
  it("ends an embrace on disconnect, on a private place, and when either lets go", () => {
    let s = apply(emptyFamily(), { ...ask, kind: "piggyback" }, "host", f()).state;
    s = apply(s, { type: "answer", id: ask.id, accept: true }, "sister", f()).state;
    expect(tend(s, f({ now: 1e9 })).act?.kind).toBe("piggyback");
    expect(tend(s, f({ childOnline: false })).act).toBeNull();
    expect(tend(s, f({ online: { host: false, guest: true } })).act).toBeNull();
    expect(tend(s, f({ away: { host: true, guest: false } })).act).toBeNull();
    expect(apply(s, { type: "stop" }, "guest", f()).ok).toBe(false);
    expect(apply(s, { type: "stop" }, "sister", f()).state.act).toBeNull();
  });
  it("parses only known commands", () => {
    expect(parseCommand({ type: "ask", id: "abcdef", kind: "kiss" })).toBeNull();
    expect(parseCommand({ type: "ask", id: "abcdef", kind: "hug", adult: "sister" })).toMatchObject({ adult: undefined });
    expect(parseCommand({ type: "answer", id: "abcdef" })).toBeNull();
  });
});

const env = { SESSION_SECRET: "s".repeat(64), INVITE_CODE_HOST: "HOST-CODE-LONG-1", INVITE_CODE_GUEST: "GUEST-CODE-LONG-1" };
describe("M020.1 invitation and release gates", () => {
  it("is optional, long and distinct", () => {
    expect(readSisterConfig(env)).toBeNull();
    expect(readSisterConfig({ ...env, INVITE_CODE_SISTER: "short" })).toBeNull();
    expect(readSisterConfig({ ...env, INVITE_CODE_SISTER: "TEST-890" })?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(readSisterConfig({ ...env, INVITE_CODE_SISTER: "host-code-long-1" })).toBeNull();
    expect(readSisterConfig({ ...env, INVITE_CODE_SISTER: "LITTLE-CODE-LONG" })?.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("never honours the preview switch in production, and waits for the reveal", () => {
    expect(previewUnlocked({ SWY_M020_PREVIEW: "true" })).toBe(true);
    expect(previewUnlocked({ SWY_M020_PREVIEW: "true", VERCEL_ENV: "production" })).toBe(false);
    expect(childReleased([], 1e13)).toBe(false);
    expect(childReleased([{ key: RELEASE, value: 1000 }], 1000 + 29_999)).toBe(false);
    expect(childReleased([{ key: RELEASE, value: 1000 }], 1000 + 30_000)).toBe(true);
  });
});

const person = (id: number, role: string, x: number, zone = "plaza", age = 0) => ({
  p: { id, role, name: role, appearance: { skin: "#fff", hair: "#000", hairStyle: "short", outfit: "#123456" } },
  at: { playerId: id, x, y: 400, dir: "down", moving: false, pose: "kiss-a", zone, emote: null, emoteAt: null, updatedAt: new Date(100_000 - age) },
}) as unknown as Both[number];
describe("M020.1 privacy of the shared view", () => {
  const both = [person(1, "host", 470), person(2, "guest", 1e6), person(3, "sister", 480)];
  const act = { id: "abcdef", kind: "hug", adult: "host", at: 1 } as const;
  it("hides private poses, private places and beds from the child", () => {
    const v = viewFamily("sister", both, emptyFamily(), true, { host: false, guest: true }, 100_000);
    expect(v.adults?.find((a) => a.role === "host")?.pose).toBe("none");
    expect(v.adults?.find((a) => a.role === "guest")).toMatchObject({ online: false, x: 0, y: 0 });
  });
  it("never sends adults to an adult, nor the other one's family request", () => {
    const state = { rev: 1, ask: { ...act, by: "child" as const }, act: null };
    expect(viewFamily("guest", both, state, true, { host: false, guest: false }, 100_000)).toMatchObject({ ask: null });
    expect(viewFamily("host", both, state, true, { host: false, guest: false }, 100_000).adults).toBeUndefined();
  });
  it("sends no character before release", () => {
    expect(viewFamily("host", both, emptyFamily(), false, { host: false, guest: false }, 100_000).child).toBeNull();
  });
  it("treats a stale presence as offline and holds her beside or on the adult", () => {
    expect(facts([both[0], person(3, "sister", 480, "plaza", 20_000)], { host: false, guest: false }, 100_000).childOnline).toBe(false);
    expect(heldAt({ ...act, kind: "piggyback" }, { x: 1, y: 2 }, { x: 470, y: 400 })).toEqual({ x: 470, y: 400 });
    expect(heldAt(act, { x: 1, y: 2 }, { x: 470, y: 500 })).toEqual({ x: 461, y: 500 });
    // Never into a wall: where the side is blocked she stays on the adult's own spot.
    expect(heldAt(act, { x: 1, y: 2 }, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
    expect(heldAt(null, { x: 1, y: 2 }, { x: 470, y: 400 })).toBeNull();
  });
});

describe("M020.1 rejoining", () => {
  const both = [person(1, "host", 470), person(3, "sister", 800)];
  const bed = { host: false, guest: false };
  it("keeps her place after a blink and returns her beside an adult after an absence", () => {
    expect(rejoinSpot(person(3, "sister", 800, "plaza", 5000).at, both, bed, 100_000)).toBeNull();
    const spot = rejoinSpot(person(3, "sister", 800, "plaza", 60_000).at, both, bed, 100_000)!;
    expect(Math.hypot(spot.x - 470, spot.y - 400)).toBeLessThan(40);
  });
  it("never rejoins an adult who is in bed", () => {
    expect(rejoinSpot(null, both, { host: true, guest: false }, 100_000)).toBeNull();
  });
});

describe("M020.1 companion hand-over", () => {
  const kid = (): DrivenBody => ({ x: 1, y: 2, dir: "down", pose: "stand", lift: 0, alpha: 1, depthBias: 0 });
  const child = { x: 100, y: 200, dir: "left" as const, moving: true, pose: "none", zone: "plaza", emote: null, emoteAt: 0, online: true, name: "L", looks: {} as never };
  it("drives the existing kid only while she is connected, then leaves it untouched", () => {
    const link = new FamilyLink(), k = kid();
    expect(link.drive(k, 0)).toBe(false);
    link.apply({ rev: 1, released: true, child, ask: null, act: null });
    expect(link.drive(k, 0)).toBe(true);
    expect(k).toMatchObject({ x: 100, y: 200, dir: "left", pose: "walk0" });
    link.apply({ rev: 1, released: true, child: { ...child, online: false, x: 900 }, ask: null, act: null });
    expect(link.drive(k, 0)).toBe(false);
    expect(k.x).toBe(100);
  });
  it("carries her on the adult", () => {
    const link = new FamilyLink(), k = kid();
    link.apply({ rev: 2, released: true, child, ask: null, act: { id: "abcdef", kind: "piggyback", adult: "host", at: 0 } });
    link.drive(k, 0, { x: 50, y: 60, dir: "up", online: true });
    expect(k).toMatchObject({ x: 50, y: 60, pose: "carried", lift: 9 });
  });
});
