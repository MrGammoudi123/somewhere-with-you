# Somewhere With You

> Even when we're apart, we have somewhere to be together.

A private, persistent, real-time multiplayer pixel-art world for exactly two people.
Target: playable and deployed before **midnight, December 31 2026** — and kept alive throughout 2027.

**World:** the *Island of Lanterns* — a private magical island with sakura, a river, seven places that matter, and a hill that sees the first sunrise of the year.

## What exists today (M001 foundation + early M002/M003/M005/M006 slices)

| Area | State |
| --- | --- |
| Invitation-only access (hashed codes, httpOnly sessions, rate-limited) | ✅ implemented |
| Phaser 3 world: tile map, collision, camera, depth sorting | ✅ implemented |
| Original procedural pixel art (tiles, props, 3 buildings, animated water, 2 customizable characters) | ✅ first pass |
| Day/night lighting, lamps, fireflies, falling petals | ✅ implemented |
| Desktop (WASD / arrows) + mobile (virtual joystick) controls | ✅ implemented |
| Two-player realtime sync, partner presence, reconnection | ✅ implemented (HTTP sync; Colyseus is a later swap – see ADR-002) |
| Chat bubbles, emotes, wave | ✅ implemented |
| Hug / hold hands with consent + aligned two-character poses, sit | ✅ implemented |
| Shared journal (PostgreSQL) | ✅ implemented |
| Character creator (name, hair, skin, outfit) | ✅ implemented |
| Interiors, mini-games, shared tree, scheduled letters, cinema, voice | ⏳ planned (see docs/ROADMAP.md) |
| **Midnight Hill finale (countdown, fireworks, surprise, replay)** | ⏳ M007 — the core of v1.0 |

Nothing in this table is marked "verified for release" until it is checked off in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) with evidence.

## Run it

```bash
cp .env.example .env        # set real secrets
npm ci
# For a NEW empty local database only: npx drizzle-kit push
# Existing Arena database: do not reset or recreate tables.
npm run dev                 # http://localhost:3000
npx vitest run              # unit tests (map reachability, collision…)
```

Set both distinct invitation codes and an explicit session secret in the server environment. The previous public fallback/example values are rejected. See [Arena invitation recovery](docs/ARENA_INVITATIONS.md).

Debug the lighting: `/?hour=23` previews the world at 23:00.

## Repository map

```
src/app          Next.js app: pages + API routes (auth, sync, chat, interactions, journal)
src/game         Phaser engine code: map (pure data), art generators, scene, net client, bridge
src/components   React UI: gate, cinematic intro, character creator, HUD, journal
src/db           Drizzle schema + client
src/lib          server-only auth/world helpers
docs/            GAME_DESIGN, ART_BIBLE, ARCHITECTURE (+ADRs), ROADMAP, SECURITY, RELEASE_CHECKLIST
tests/           unit (Vitest) · integration · multiplayer · visual
assets/ maps/    production asset folders (hand-painted sheets will override procedural textures)
.github/         CI workflow, mission issue template
```

## Private preview

This recovery package is for private Arena preview only. Do not run the bundled publish script.
