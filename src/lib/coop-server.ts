import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { presence, worldState } from "@/db/schema";
import { emptyGarden, emptyQuestion, answerQuestion, coffeePress, gardenPlant, gardenWater, isFresh, nextQuestion, revealedPartnerAnswer, ANSWER_MAX, type CoffeeRecord, type GardenRecord, type QuestionRecord, type Role, partnerOf, EMPTY_PRESSES } from "@/game/coop";
import { QUESTIONS } from "@/game/questions";
import { T, fill } from "@/lib/i18n";
import { PARTNER_TIMEOUT_MS } from "@/lib/world";

/**
 * Server-authoritative co-op state, stored in the existing `world_state` key/value table
 * (no schema migration). Writes are serialized with an advisory lock so two presses that
 * arrive at the same moment cannot overwrite each other.
 */
const KEYS = { garden: "coop:garden", coffee: "coop:coffee", question: "coop:question" } as const;
const LOCK = sql`select pg_advisory_xact_lock(735920, 2)`;

type Me = { id: number; role: Role | string };

export type CoopSnapshot = {
  t: number;
  garden: { stage: number; mine: boolean; partner: boolean };
  coffee: { count: number; mine: boolean; partner: boolean };
  question: { index: number; total: number; text: string; mine: string | null; partner: string | null; revealed: boolean };
};

type Stored = { garden: GardenRecord; coffee: CoffeeRecord; question: QuestionRecord };

function roleOf(me: { role: string }): Role {
  return me.role === "guest" ? "guest" : "host";
}

async function readStored(tx: Pick<typeof db, "select">): Promise<Stored> {
  const rows = await tx.select().from(worldState).where(inArray(worldState.key, Object.values(KEYS)));
  const get = <T>(key: string, fb: T): T => (rows.find((r) => r.key === key)?.value as T | undefined) ?? fb;
  return {
    garden: get<GardenRecord>(KEYS.garden, emptyGarden()),
    coffee: get<CoffeeRecord>(KEYS.coffee, { count: 0, presses: { ...EMPTY_PRESSES } }),
    question: get<QuestionRecord>(KEYS.question, emptyQuestion()),
  };
}

function snapshotFor(role: Role, s: Stored, now: number): CoopSnapshot {
  const partner = partnerOf(role);
  const idx = ((s.question.index % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length;
  const mine = s.question.answers[role];
  const theirs = revealedPartnerAnswer(s.question, role);
  return {
    t: now,
    garden: {
      stage: s.garden.stage,
      mine: isFresh(s.garden.presses[role], now),
      partner: isFresh(s.garden.presses[partner], now),
    },
    coffee: {
      count: s.coffee.count,
      mine: isFresh(s.coffee.presses[role], now),
      partner: isFresh(s.coffee.presses[partner], now),
    },
    question: {
      index: idx,
      total: QUESTIONS.length,
      text: QUESTIONS[idx],
      mine,
      partner: theirs,
      revealed: !!mine && !!theirs,
    },
  };
}

export async function getCoopSnapshot(me: Me): Promise<CoopSnapshot> {
  const s = await readStored(db);
  return snapshotFor(roleOf(me), s, Date.now());
}

/** Is this player really in the zone they claim, based on their last sync (<= timeout)? */
async function inZone(playerId: number, zone: string): Promise<boolean> {
  const [p] = await db.select().from(presence).where(eq(presence.playerId, playerId)).limit(1);
  return !!p && p.zone === zone && Date.now() - p.updatedAt.getTime() < PARTNER_TIMEOUT_MS;
}

export type CoopAction = "plant" | "water" | "coffee" | "answer" | "nextQuestion";

export type CoopResult =
  | { ok: true; completed: boolean; snapshot: CoopSnapshot }
  | { ok: false; status: number; error: string; snapshot?: CoopSnapshot };

export async function runCoopAction(me: Me, action: CoopAction, text?: unknown): Promise<CoopResult> {
  const role = roleOf(me);
  const needZone = action === "plant" || action === "water" ? "garden" : action === "coffee" || action === "answer" || action === "nextQuestion" ? "cafe" : null;
  if (!needZone) return { ok: false, status: 400, error: T.coop.error };
  // Cheap input validation first, then the presence check.
  let answer = "";
  if (action === "answer") {
    answer = typeof text === "string" ? text.replace(/[\u0000-\u001f\u007f]/g, " ").trim() : "";
    if (!answer) return { ok: false, status: 400, error: T.journal.error };
    if (answer.length > ANSWER_MAX) return { ok: false, status: 400, error: T.coop.answerTooLong };
  }

  if (!(await inZone(me.id, needZone))) return { ok: false, status: 409, error: T.coop.needBoth };

  return db.transaction(async (tx) => {
    await tx.execute(LOCK);
    const s = await readStored(tx);
    const now = Date.now();
    let completed = false;
    let error: string | null = null;

    if (action === "plant") {
      const next = gardenPlant(s.garden);
      if (next) s.garden = next;
      else error = T.coop.error;
    } else if (action === "water") {
      const r = gardenWater(s.garden, role, now);
      if (!r) error = T.coop.plant;
      else {
        s.garden = r.record;
        completed = r.completed;
      }
    } else if (action === "coffee") {
      const r = coffeePress(s.coffee, role, now);
      s.coffee = r.record;
      completed = r.completed;
    } else if (action === "answer") {
      s.question = answerQuestion(s.question, role, answer);
    } else if (action === "nextQuestion") {
      s.question = nextQuestion(s.question, QUESTIONS.length);
    }

    const changed: [string, unknown][] = [];
    if (action === "plant" || action === "water") changed.push([KEYS.garden, s.garden]);
    if (action === "coffee") changed.push([KEYS.coffee, s.coffee]);
    if (action === "answer" || action === "nextQuestion") changed.push([KEYS.question, s.question]);
    for (const [key, value] of changed) {
      await tx
        .insert(worldState)
        .values({ key, value: value as object })
        .onConflictDoUpdate({ target: worldState.key, set: { value: value as object, updatedAt: new Date() } });
    }

    const snapshot = snapshotFor(role, s, now);
    if (error) return { ok: false as const, status: 409, error, snapshot };
    return { ok: true as const, completed, snapshot };
  });
}

/** Human message for a completed garden stage (used by the HUD and tests). */
export function gardenMilestone(stage: number, partnerName: string): string {
  if (stage >= 5) return T.coop.bloom;
  return fill(T.coop.waterDone, { name: partnerName });
}
