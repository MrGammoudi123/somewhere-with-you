/**
 * Cosmetic weather, derived only from the server clock: both screens agree without a single write,
 * and nothing here can touch unlock times. Clear skies are forced around the New Year finale.
 */
import { hash2 } from "@/game/map";
import { MIDNIGHT_AT } from "@/lib/midnight";

export type Weather = "clear" | "breeze" | "drizzle" | "rain" | "mist";
export const WEATHER_NAMES: Record<Weather, string> = { clear: "Clear sky", breeze: "Gentle breeze", drizzle: "Drizzle", rain: "Soft rain", mist: "Morning mist" };
export const SLOT_MS = 20 * 60_000;
export const FADE_MS = 45_000;
/** 1 January 2027, 00:00 Africa/Tunis. Used only to keep the finale's sky clear. */
export const FINALE_AT = MIDNIGHT_AT;
/** Do not overlay the existing celebration or its protected chapter. */
export const quietWindow = (now: number) => {
  const t = now - FINALE_AT;
  // Short transition windows only. Actual active cinematics are independently
  // observed by the client, so ordinary activities remain available tonight.
  return (t >= -15_000 && t < 90_000) || (t >= 14 * 60_000 + 55_000 && t < 16 * 60_000 + 30_000);
};

export function weatherOf(slot: number): Weather {
  const start = slot * SLOT_MS;
  if (start < FINALE_AT + 2 * 3600_000 && start + SLOT_MS > FINALE_AT - 2 * 3600_000) return "clear";
  const h = hash2(slot % 100_000, 11, 1801);
  return h < 0.52 ? "clear" : h < 0.7 ? "breeze" : h < 0.8 ? "drizzle" : h < 0.9 ? "rain" : "mist";
}

/** Current weather with a 0…1 strength that fades in and out at the slot boundaries. */
export function weatherAt(ms: number): { kind: Weather; strength: number } {
  const slot = Math.floor(ms / SLOT_MS), t = ms - slot * SLOT_MS, kind = weatherOf(slot);
  let strength = 1;
  if (t < FADE_MS && weatherOf(slot - 1) !== kind) strength = t / FADE_MS;
  if (SLOT_MS - t < FADE_MS && weatherOf(slot + 1) !== kind) strength = (SLOT_MS - t) / FADE_MS;
  return { kind, strength };
}
export const isWet = (k: Weather) => k === "rain" || k === "drizzle";
