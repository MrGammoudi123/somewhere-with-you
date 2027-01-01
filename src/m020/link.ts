/** Client side of the family state. Lives on the GameBridge so the scene and the HUD share one copy. */
import { Trail } from "@/game/interp";
import { BESIDE, type Command, type FamilyView } from "./shared";

/** The fields of the chapter companion's `kid` that a real player takes over. */
export type DrivenBody = { x: number; y: number; dir: "up" | "down" | "left" | "right"; pose: string; m17Frame?: string; m17Detail?: unknown; lift: number; alpha: number; depthBias: number };
type Holder = { x: number; y: number; dir: DrivenBody["dir"]; online: boolean } | null;

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export class FamilyLink {
  view: FamilyView | null = null;
  /** The restored chapter's companion calls drive() each frame; then the public layer stays out of its way. */
  drivenAt = -1e9;
  /** Localhost QA only: sample the real companion rather than the fallback renderer. */
  protectedSample: { x: number; y: number; auto: boolean; at: number } | null = null;
  /** The child's own gesture, shown on her screen without waiting for the server. */
  gesture: { kind: string; at: number } | null = null;
  private trail = new Trail();
  private trailed: unknown = null;
  private listeners = new Set<() => void>();
  private key = "";
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l); }; };
  snapshot = () => this.view;

  /** True when somebody moved or something happened: the sync then stays quick. */
  apply(next: FamilyView): boolean {
    const old = this.view;
    // A slow reply must not bring back an invitation that has already been answered.
    if (old && next.rev < old.rev) next = { ...next, rev: old.rev, ask: old.ask, act: old.act };
    const key = JSON.stringify([next.rev, next.released, next.child?.online, next.child?.x, next.child?.y, next.child?.emoteAt, next.adults?.map((a) => [a.online, a.x, a.y, a.emoteAt])]);
    this.view = next;
    if (key === this.key) return false;
    this.key = key;
    for (const l of this.listeners) l();
    return true;
  }
  get othersOnline() {
    const v = this.view;
    return !!v && (v.adults ? v.adults.some((a) => a.online) : !!v.child?.online);
  }
  /**
   * For the restored chapter's companion, called once per frame after its own decisions. While the third
   * player is connected she is the controller; otherwise this returns false and nothing is touched, so
   * the autonomous behaviour simply continues from where she was.
   */
  drive(kid: DrivenBody, clock: number, holder: Holder = null): boolean {
    const v = this.view, c = v?.child;
    if (!v?.released || !c?.online) { this.trail.clear(); this.protectedSample = { x: kid.x, y: kid.y, auto: true, at: performance.now() }; return false; }
    this.drivenAt = performance.now();
    if (c !== this.trailed) { this.trailed = c; this.trail.push(c.x, c.y, performance.now()); }
    const at = this.trail.at(performance.now()) ?? c, moving = c.moving || ("moving" in at && at.moving);
    let { x, y } = at, dir = c.dir, frame = moving ? `walk${Math.floor(clock / 154) % 4}` : c.pose === "sit" ? "sit" : "stand", lift = 0, depthBias = 0;
    const act = v.act, held = act && holder?.online ? holder : null;
    if (act && held) {
      if (act.kind === "piggyback") { x = held.x; y = held.y; dir = held.dir; frame = "carried"; lift = 9; depthBias = dir === "up" ? 1 : -1; }
      else {
        x = held.x + (c.x < held.x ? -1 : 1) * BESIDE[act.kind]; y = held.y;
        dir = act.kind === "hands" ? held.dir : held.x > x ? "right" : "left";
        if (act.kind === "hug") frame = "hug";
        else if (act.kind === "play") frame = Math.floor(clock / 1300) % 2 ? "jump" : "stand";
        else if (act.kind === "five") frame = "reach";
      }
    } else if (!moving && c.emote && clock - c.emoteAt < 2600) frame = c.emote === "wave" ? "reach" : c.emote === "sleepy" ? "blink" : "happy";
    Object.assign(kid, { x, y, dir, pose: frame, m17Frame: undefined, m17Detail: undefined, lift, alpha: 1, depthBias });
    this.protectedSample = { x, y, auto: false, at: performance.now() };
    return true;
  }
  async send(cmd: Command): Promise<{ ok: boolean; error?: string }> {
    try {
      const r = await fetch("/api/world/family", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cmd }) });
      const d = (await r.json()) as { ok?: boolean; error?: string; family?: FamilyView };
      if (d.family) this.apply(d.family);
      return { ok: r.ok && !!d.ok, error: d.error };
    } catch { return { ok: false, error: "No connection." }; }
  }
}
