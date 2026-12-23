import { describe, expect, it } from "vitest";
import {
  COOP_WINDOW_MS,
  EMPTY_PRESSES,
  GARDEN_MAX_STAGE,
  answerQuestion,
  coffeePress,
  emptyGarden,
  emptyQuestion,
  gardenPlant,
  gardenWater,
  isFresh,
  nextQuestion,
  registerPress,
  revealedPartnerAnswer,
} from "@/game/coop";
import { QUESTIONS } from "@/game/questions";

const T0 = 1_000_000;

describe("co-op presses", () => {
  it("does not complete on a single press", () => {
    const r = registerPress(EMPTY_PRESSES, "host", T0);
    expect(r.completed).toBe(false);
    expect(r.presses.host).toBe(T0);
    expect(r.presses.guest).toBeNull();
  });

  it("completes when the partner presses inside the window, in either order", () => {
    const hostFirst = registerPress(registerPress(EMPTY_PRESSES, "host", T0).presses, "guest", T0 + 5_000);
    expect(hostFirst.completed).toBe(true);
    expect(hostFirst.presses).toEqual(EMPTY_PRESSES);

    const guestFirst = registerPress(registerPress(EMPTY_PRESSES, "guest", T0).presses, "host", T0 + COOP_WINDOW_MS);
    expect(guestFirst.completed).toBe(true);
  });

  it("does not complete when the partner press is stale", () => {
    const first = registerPress(EMPTY_PRESSES, "host", T0);
    const late = registerPress(first.presses, "guest", T0 + COOP_WINDOW_MS + 1);
    expect(late.completed).toBe(false);
    expect(late.presses.guest).toBe(T0 + COOP_WINDOW_MS + 1);
  });

  it("does not complete from one player spamming the button (repeat presses refresh only that player)", () => {
    let p = EMPTY_PRESSES;
    for (let i = 0; i < 20; i++) {
      const r = registerPress(p, "host", T0 + i * 100);
      expect(r.completed).toBe(false);
      p = r.presses;
    }
    expect(p.guest).toBeNull();
  });

  it("reports freshness only inside the window", () => {
    expect(isFresh(T0, T0)).toBe(true);
    expect(isFresh(T0, T0 + COOP_WINDOW_MS)).toBe(true);
    expect(isFresh(T0, T0 + COOP_WINDOW_MS + 1)).toBe(false);
    expect(isFresh(null, T0)).toBe(false);
  });
});

describe("garden", () => {
  it("cannot be watered before it is planted", () => {
    expect(gardenWater(emptyGarden(), "host", T0)).toBeNull();
  });

  it("plants once, solo, and only from empty soil", () => {
    const planted = gardenPlant(emptyGarden());
    expect(planted?.stage).toBe(1);
    expect(gardenPlant(planted!)).toBeNull();
  });

  it("grows one stage per shared watering and caps at full bloom", () => {
    let g = gardenPlant(emptyGarden())!;
    let t = T0;
    for (let stage = 2; stage <= GARDEN_MAX_STAGE; stage++) {
      const a = gardenWater(g, "guest", t)!;
      expect(a.completed).toBe(false);
      const b = gardenWater(a.record, "host", t + 10_000)!;
      expect(b.completed).toBe(true);
      expect(b.record.stage).toBe(stage);
      g = b.record;
      t += 60_000;
    }
    // Full bloom: further watering does not grow past the maximum.
    const extra1 = gardenWater(g, "host", t)!;
    const extra2 = gardenWater(extra1.record, "guest", t + 1)!;
    expect(extra2.completed).toBe(false);
    expect(extra2.record.stage).toBe(GARDEN_MAX_STAGE);
  });

  it("a stale single watering does not count", () => {
    const g = gardenPlant(emptyGarden())!;
    const a = gardenWater(g, "host", T0)!;
    const b = gardenWater(a.record, "guest", T0 + COOP_WINDOW_MS + 500)!;
    expect(b.completed).toBe(false);
    expect(b.record.stage).toBe(1);
  });
});

describe("café coffee", () => {
  it("counts each completed shared coffee", () => {
    const base = { count: 0, presses: { ...EMPTY_PRESSES } };
    const a = coffeePress(base, "host", T0);
    const b = coffeePress(a.record, "guest", T0 + 1000);
    expect(b.completed).toBe(true);
    expect(b.record.count).toBe(1);
    expect(b.record.presses).toEqual(EMPTY_PRESSES);
  });
});

describe("question of the night", () => {
  it("reveals the partner's answer only after I have answered", () => {
    let q = emptyQuestion();
    q = answerQuestion(q, "guest", "Ma n7ebch nkoun fi blasa wa7da");
    expect(revealedPartnerAnswer(q, "host")).toBeNull();
    q = answerQuestion(q, "host", "Iyeh, bel 3echa");
    expect(revealedPartnerAnswer(q, "host")).toBe("Ma n7ebch nkoun fi blasa wa7da");
    expect(revealedPartnerAnswer(q, "guest")).toBe("Iyeh, bel 3echa");
  });

  it("moving to the next question clears answers and wraps around the deck", () => {
    const q = answerQuestion(emptyQuestion(), "host", "x");
    const n = nextQuestion(q, QUESTIONS.length);
    expect(n.index).toBe(1);
    expect(n.answers).toEqual({ host: null, guest: null });
    const last = nextQuestion({ index: QUESTIONS.length - 1, answers: { host: null, guest: null } }, QUESTIONS.length);
    expect(last.index).toBe(0);
  });

  it("deck is non-empty and every prompt is a readable sentence", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(8);
    for (const q of QUESTIONS) {
      expect(q.trim().length).toBeGreaterThan(15);
      expect(q.endsWith("?")).toBe(true);
    }
  });
});
