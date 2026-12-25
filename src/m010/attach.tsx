/**
 * The single hook into the existing game: give M010 the running Phaser game.
 * It waits for the world scene, adds the island atmosphere and the bedroom door, and removes
 * itself when the game is destroyed. If anything here fails, the island carries on unchanged.
 */
import type Phaser from "phaser";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import type { GameBridge } from "@/game/bridge";
import { ROOMS, roomAt } from "@/game/rooms";
import { DemoBedroom, ServerLink } from "./bedroom/link";
import type { Role } from "./bedroom/state";
import Dock, { type Where } from "./Dock";
import { IslandPolish } from "./island/polish";

export function attachM010(game: Phaser.Game) {
  if (typeof window === "undefined") return;
  const review = process.env.SWY_REVIEW_BUILD === "true";
  const query = new URLSearchParams(window.location.search);
  // Review builds only: the untouched island, for before/after comparison.
  if (review && query.get("m010") === "off") return;
  const demo = review && window.location.pathname.startsWith("/rehearsal-preview");

  let where: Where = { home: false, bed: false };
  const listeners = new Set<() => void>();
  const store = { get: () => where, subscribe: (f: () => void) => { listeners.add(f); return () => void listeners.delete(f); } };

  let polish: IslandPolish | null = null;
  let scene: Phaser.Scene | null = null;
  let host: HTMLDivElement | null = null;
  let root: ReturnType<typeof createRoot> | null = null;
  let failed = false;
  const demoWorld = demo ? new DemoBedroom() : null;

  const onUpdate = (_time: number, delta: number) => {
    if (!polish) return;
    const bridge = game.registry.get("bridge") as GameBridge;
    try {
      polish.update(delta);
      const room = roomAt(bridge.local)?.id;
      const home = room === "home-in";
      const x = bridge.local.x - ROOMS["home-in"].x, y = bridge.local.y;
      const bed = home && x > 196 && y < 132;
      if (home !== where.home || bed !== where.bed) {
        where = { home, bed };
        listeners.forEach((f) => f());
      }
    } catch (e) {
      console.warn("[m010] atmosphere switched off", e);
      scene?.events.off("update", onUpdate);
    }
  };

  const start = () => {
    if (polish || failed) return;
    const world = game.scene.getScene("world");
    const bridge = game.registry.get("bridge") as GameBridge | undefined;
    if (!world || !bridge || !world.sys.isActive()) return;
    game.events.off("step", start);
    try {
      scene = world;
      polish = new IslandPolish(world, bridge);
      world.events.on("update", onUpdate);
      host = document.body.appendChild(document.createElement("div"));
      root = createRoot(host);
      const role: Role = query.get("as") === "host" ? "host" : "guest";
      const pause = (on: boolean) => { if (on) game.loop.sleep(); else game.loop.wake(); };
      root.render(createElement(Dock, { store, bridge, demo, pause, makeLink: () => (demoWorld ? demoWorld.link(role, true) : new ServerLink()) }));
    } catch (e) {
      failed = true;
      console.warn("[m010] not attached", e);
    }
  };

  game.events.on("step", start);
  game.events.once("destroy", () => {
    game.events.off("step", start);
    polish = null;
    const r = root, h = host;
    // React must not unmount a root while another one is rendering.
    setTimeout(() => { r?.unmount(); h?.remove(); }, 0);
  });
}
