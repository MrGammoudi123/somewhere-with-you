# Architecture

## Current (what is actually deployed from this repo)

```
Browser (React + Phaser 3)
  ├─ GameBridge  — shared mutable state between React HUD and Phaser scene (no React re-renders in the game loop)
  ├─ NetClient   — realtime transport (HTTPS sync loop, 100–250 ms, back-off reconnect)
  └─ Phaser WorldScene — map, collision, avatars, lighting, particles

Next.js (App Router, Node runtime)
  ├─ /api/auth/*       invitation login / logout   (sha256+pepper hashed codes, httpOnly cookie sessions)
  ├─ /api/world/sync   publish my state ⇄ receive partner, chat, interaction updates (single round trip)
  ├─ /api/world/chat   private messages
  ├─ /api/world/interact  consent flow for hug / hold hands
  ├─ /api/journal      shared memories
  └─ /api/me           profile + character creator

PostgreSQL (Drizzle): players, sessions, presence, messages, interactions, journal_entries, world_state
```

Shared, engine-free logic lives in `src/game/map.ts` (map data, collision, reachability) so the server can validate positions later and Vitest can test it without a browser.

## ADRs

### ADR-001 — Phaser 3 for rendering
Mature 2D engine, WebGL with canvas fallback, camera/tween/particle systems, runs on mobile Safari/Chrome. We use it in `pixelArt` mode with integer zoom (2×–4×) for crisp pixels. Assets are currently generated procedurally in code (`src/game/art.ts`) and registered under stable texture keys, so hand-painted atlases can replace them without gameplay changes.

### ADR-002 — Realtime transport: HTTP sync now, Colyseus when justified
The proposal named Colyseus. Colyseus needs a long-lived WebSocket server; the current deployment target is a Next.js + PostgreSQL runtime that serves short request/response handlers. For **exactly two players** a 100–250 ms sync loop is adequate, trivially private (cookie auth on every request) and has no extra infrastructure to fail on New Year's Eve.
**Swap triggers:** measured latency > 250 ms p95 on real devices, visible jitter during hug alignment, or the need for server-authoritative mini-games. The swap is isolated to `src/game/net.ts` (same handlers/bridge contract) plus a Colyseus room in `apps/server`.

### ADR-003 — Hosting & budget
$5–15/month tier: one Node host (Railway/Fly/Render) for Next.js, managed PostgreSQL (Supabase/Neon free→$5). Cloudflare in front for TLS/DNS if a custom domain is bought. Voice (LiveKit) deferred (P2) — it is the first thing cut.

### ADR-004 — Privacy model
Two fixed identities (`host`, `guest`) seeded from invitation codes held only in environment variables. No public sign-up. No personal media in git (see SECURITY.md, PERSONAL_CONTENT.md).

## Known limitations (honest list)
- Presence timeout is 8 s; no server-side movement validation (acceptable: two trusted players).
- Chat/journal are plaintext in the database (encrypted at rest by the host if enabled).
- Brute-force limiter is per-process memory — fine for one instance.
- Interiors are not built yet; doors only mark where they will be.
