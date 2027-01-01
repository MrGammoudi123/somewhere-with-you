/**
 * M020.1 — the third player. Pure rules shared by server and client: no DB, DOM or protected imports.
 * The two adults are "host" and "guest"; the third account ("sister") drives the child.
 */
export const CHILD = "sister";
export type Adult = "host" | "guest";
export type Member = Adult | typeof CHILD;
export const isAdult = (r: string): r is Adult => r === "host" || r === "guest";

export const FAMILY_KEY = "m020:family";
export const CHILD_TAB_KEY = "m020:tab";
export const ASK_TTL_MS = 30_000;
/** Matches the island's existing interaction range. */
export const RANGE = 56;
/** The child appears to her account only after the approved reveal moment (release + 30 seconds, following the original manual presentation). */
export const REVEAL_DELAY_MS = 30_000;

export const FAMILY_KINDS = ["hug", "hands", "piggyback", "play", "five"] as const;
export type FamilyKind = (typeof FAMILY_KINDS)[number];
/** How far beside the adult she stands, so arms meet instead of stretching across the gap. */
export const BESIDE: Record<FamilyKind, number> = { hug: 9, hands: 11, piggyback: 0, play: 15, five: 12 };
/** null: lasts until somebody lets go. */
export const DURATION: Record<FamilyKind, number | null> = { hug: 3600, five: 2200, play: 5200, hands: null, piggyback: null };
export const LABEL: Record<FamilyKind, string> = { hug: "Hug", hands: "Hold hands", piggyback: "Piggyback", play: "Play peekaboo", five: "High five" };
export const CHILD_EMOTES = ["wave", "heart", "laugh", "sparkle", "shy", "sleepy"] as const;

export type Ask = { id: string; kind: FamilyKind; by: "child" | "adult"; adult: Adult; at: number };
export type Active = { id: string; kind: FamilyKind; adult: Adult; at: number };
export type FamilyState = { rev: number; ask: Ask | null; act: Active | null };
export const emptyFamily = (): FamilyState => ({ rev: 0, ask: null, act: null });

export function readFamily(value: unknown): FamilyState {
  const v = value as Partial<FamilyState> | null | undefined;
  return v && typeof v.rev === "number" ? { rev: v.rev, ask: v.ask ?? null, act: v.act ?? null } : emptyFamily();
}

export type Command =
  | { type: "ask"; id: string; kind: FamilyKind; adult?: Adult }
  | { type: "answer"; id: string; accept: boolean }
  | { type: "cancel"; id: string }
  | { type: "stop" };

export function parseCommand(v: unknown): Command | null {
  const c = v as Record<string, unknown> | null;
  if (!c || typeof c !== "object") return null;
  const id = typeof c.id === "string" && /^[\w-]{6,48}$/.test(c.id) ? c.id : null;
  if (c.type === "stop") return { type: "stop" };
  if (!id) return null;
  if (c.type === "cancel") return { type: "cancel", id };
  if (c.type === "answer") return typeof c.accept === "boolean" ? { type: "answer", id, accept: c.accept } : null;
  if (c.type === "ask" && FAMILY_KINDS.includes(c.kind as FamilyKind)) {
    const adult = typeof c.adult === "string" && isAdult(c.adult) ? c.adult : undefined;
    return { type: "ask", id, kind: c.kind as FamilyKind, adult };
  }
  return null;
}

/** What the server knows right now. Nothing here comes from the request body. */
export type Facts = {
  now: number;
  childOnline: boolean;
  online: Record<Adult, boolean>;
  /** Same room and within reach. */
  near: Record<Adult, boolean>;
  /** In a place the child may not follow (bookshop, cinema, bed). */
  away: Record<Adult, boolean>;
};

/** Expire what is over. Returns the same object when nothing changed. */
export function tend(s: FamilyState, f: Facts): FamilyState {
  let { ask, act } = s;
  const gone = (a: Adult) => !f.childOnline || !f.online[a] || f.away[a];
  if (ask && (f.now - ask.at >= ASK_TTL_MS || gone(ask.adult))) ask = null;
  if (act) {
    const d = DURATION[act.kind];
    if (gone(act.adult) || (d !== null && f.now - act.at >= d)) act = null;
  }
  return ask === s.ask && act === s.act ? s : { rev: s.rev + 1, ask, act };
}

export type Result = { ok: true; state: FamilyState } | { ok: false; code: "far" | "busy" | "offline" | "stale" | "bad"; state: FamilyState };

export function apply(before: FamilyState, cmd: Command, actor: Member, f: Facts): Result {
  const s = tend(before, f), child = actor === CHILD;
  const fail = (code: Extract<Result, { ok: false }>["code"]): Result => ({ ok: false, code, state: s });
  const save = (patch: Partial<FamilyState>): Result => ({ ok: true, state: { ...s, ...patch, rev: s.rev + 1 } });
  const side = child ? "child" : "adult";
  if (cmd.type === "ask") {
    const adult = child ? cmd.adult : (actor as Adult);
    if (!adult) return fail("bad");
    // A retried request is not a second invitation.
    if (s.ask?.id === cmd.id || s.act?.id === cmd.id) return { ok: true, state: s };
    if (!f.childOnline || !f.online[adult] || f.away[adult]) return fail("offline");
    if (s.act || s.ask) return fail("busy");
    if (!f.near[adult]) return fail("far");
    return save({ ask: { id: cmd.id, kind: cmd.kind, by: side, adult, at: f.now } });
  }
  if (cmd.type === "cancel") {
    const a = s.ask;
    if (!a || a.id !== cmd.id || a.by !== side || (!child && a.adult !== actor)) return fail("stale");
    return save({ ask: null });
  }
  if (cmd.type === "answer") {
    const a = s.ask;
    // Only the one who was asked may answer.
    if (!a || a.id !== cmd.id || a.by === side || (!child && a.adult !== actor)) return fail("stale");
    if (!cmd.accept) return save({ ask: null });
    if (!f.near[a.adult]) return fail("far");
    return save({ ask: null, act: { id: a.id, kind: a.kind, adult: a.adult, at: f.now } });
  }
  // Either of the two holding on may let go; nobody else can end it for them.
  if (!s.act) return { ok: true, state: s };
  if (!child && s.act.adult !== actor) return fail("stale");
  return save({ act: null });
}

export type Body = { x: number; y: number; dir: "up" | "down" | "left" | "right"; moving: boolean; pose: string; zone: string; emote: string | null; emoteAt: number; online: boolean };
export type ChildView = Body & { name: string; looks: Record<Adult, { skin: string; hair: string; hairStyle: "short" | "long" | "bun" | "curly"; outfit: string }> };
export type AdultView = Body & { role: Adult; name: string; appearance: ChildView["looks"]["host"] };
export type FamilyView = {
  rev: number;
  released: boolean;
  child: ChildView | null;
  ask: Ask | null;
  act: Active | null;
  /** Only ever sent to the child: the adults she is allowed to see. */
  adults?: AdultView[];
};
