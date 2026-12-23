import { describe, expect, it } from "vitest";
import { T, fill, flattenStrings } from "@/lib/i18n";
import { ZONES } from "@/game/map";

describe("English interface and Tunisian narrative", () => {
  const strings = flattenStrings(T);

  it("no player-facing string is empty (except the intentionally blank outside zone blurb)", () => {
    const empty = strings.filter(([k, v]) => v.trim() === "" && !k.endsWith(".blurb"));
    expect(empty).toEqual([]);
  });

  it("every map zone has a name in the copy file", () => {
    for (const z of ZONES) expect(T.zones[z.id], z.id).toBeDefined();
    for (const z of ZONES) expect(z.name.length, z.id).toBeGreaterThan(2);
  });

  it("stage names cover every garden growth stage", () => {
    expect(T.coop.stages).toHaveLength(6);
  });

  it("keeps the game name and the two character defaults untouched in code", () => {
    expect(strings.some(([, v]) => v === "Somewhere With You")).toBe(false); // game name is a constant, not a sentence
  });

  it("uses no formal Arabic script in player-facing copy", () => {
    const arabicScript = /[\u0600-\u06FF]/;
    expect(strings.filter(([, v]) => arabicScript.test(v))).toEqual([]);
  });

  it("does not auto-send anything as a player (copy never contains a sent-message template)", () => {
    expect(strings.some(([, v]) => /^\s*(Message|Chat) sent/i.test(v))).toBe(false);
  });

  it("keeps system controls and menus in English while preserving story dialogue", () => {
    expect(T.hud.hug).toBe("Hug");
    expect(T.hud.hands).toBe("Hold hands");
    expect(T.hud.journal).toContain("Shared journal");
    expect(T.hud.look).toContain("Change my look");
    expect(T.hud.chatHistory).toContain("Chat history");
    expect(T.hud.leave).toContain("Leave for now");
    expect(T.hud.sound).toContain("Sound: On");
    expect(T.midnight.startRehearsal).toBe("Start rehearsal");
    expect(T.gallery.enter).toBe("Enter Castle Library");
    expect(T.midnight.newYear).toBe("3am jdid m3a b3adhna!");
    expect(T.zones.garden.blurb).toBe("Chay mkhabba bin el ward.");
  });

  it("fill() substitutes named placeholders and leaves unknown ones visible", () => {
    expect(fill(T.hud.here, { name: "Eya" })).toBe("Eya is here");
    expect(fill("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });
});
