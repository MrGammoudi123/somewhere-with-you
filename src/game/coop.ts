/**
 * Pure co-op rules shared by the API (authority) and the UI (display).
 * No DB, no Phaser, no React: fully unit-tested in tests/unit/coop.test.ts.
 *
 * Model: a co-op task completes when BOTH players press it within COOP_WINDOW_MS.
 * Presses are stored as server timestamps, so refreshes, reconnects and two devices
 * all see the same progress.
 */

export type Role = "host" | "guest";
export const ROLES: Role[] = ["host", "guest"];
export const partnerOf = (r: Role): Role => (r === "host" ? "guest" : "host");

export const COOP_WINDOW_MS = 60_000;
export const GARDEN_MAX_STAGE = 5;
export const ANSWER_MAX = 200;

export type Presses = Record<Role, number | null>;
export const EMPTY_PRESSES: Presses = { host: null, guest: null };

export type GardenRecord = { stage: number; presses: Presses };
export type CoffeeRecord = { count: number; presses: Presses };
export type QuestionRecord = { index: number; answers: Record<Role, string | null> };

export type PressResult<T extends { presses: Presses }> = { record: T; completed: boolean };

/**
 * Register one press. If the partner pressed within the window, the task completes and
 * both presses are cleared. Otherwise the press is stored (repeat presses refresh the timer).
 */
export function registerPress(presses: Presses, role: Role, now: number): { presses: Presses; completed: boolean } {
  const otherAt = presses[partnerOf(role)];
  const otherFresh = otherAt !== null && now >= otherAt && now - otherAt <= COOP_WINDOW_MS;
  if (otherFresh) return { presses: { ...EMPTY_PRESSES }, completed: true };
  return { presses: { ...presses, [role]: now }, completed: false };
}

/** A press only counts as "waiting" while it is still inside the window. */
export function isFresh(at: number | null, now: number): boolean {
  return at !== null && now >= at && now - at <= COOP_WINDOW_MS;
}

export function emptyGarden(): GardenRecord {
  return { stage: 0, presses: { ...EMPTY_PRESSES } };
}

/** Garden actions: planting turns empty soil into a seed (solo); watering grows the tree (together). */
export function gardenPlant(g: GardenRecord): GardenRecord | null {
  if (g.stage !== 0) return null;
  return { ...g, stage: 1 };
}

export function gardenWater(g: GardenRecord, role: Role, now: number): { record: GardenRecord; completed: boolean } | null {
  if (g.stage < 1) return null; // nothing planted yet
  if (g.stage >= GARDEN_MAX_STAGE) return { record: g, completed: false }; // already in full bloom
  const r = registerPress(g.presses, role, now);
  const stage = r.completed ? Math.min(GARDEN_MAX_STAGE, g.stage + 1) : g.stage;
  return { record: { stage, presses: r.presses }, completed: r.completed };
}

export function coffeePress(c: CoffeeRecord, role: Role, now: number): { record: CoffeeRecord; completed: boolean } {
  const r = registerPress(c.presses, role, now);
  return { record: { count: c.count + (r.completed ? 1 : 0), presses: r.presses }, completed: r.completed };
}

export function emptyQuestion(): QuestionRecord {
  return { index: 0, answers: { host: null, guest: null } };
}

export function answerQuestion(q: QuestionRecord, role: Role, text: string): QuestionRecord {
  return { ...q, answers: { ...q.answers, [role]: text } };
}

/** Partner's answer is revealed only once I have answered too (keeps it a shared moment). */
export function revealedPartnerAnswer(q: QuestionRecord, role: Role): string | null {
  if (!q.answers[role]) return null;
  return q.answers[partnerOf(role)];
}

export function nextQuestion(q: QuestionRecord, deckSize: number): QuestionRecord {
  return { index: (q.index + 1) % Math.max(1, deckSize), answers: { host: null, guest: null } };
}
