# Changelog

## M008 — Tunisian copy, shared co-op activities, sound (this release)

### Added
- **English system UI and Tunisian Arabizi narrative** in `src/lib/i18n.ts` (gate, intro, creator, HUD, menus, consent, journal, midnight, gallery, errors, zone names). Names, the game name and player-written messages are untouched.
- **Secret Garden (co-op):** plant the seed solo, then water together. The tree grows through 6 stages (empty soil → full bloom), stored server-side and identical on every device. Simultaneous waterings complete exactly once.
- **Café (co-op):** complementary coffee task (host grinds, guest pours); both presses within 60 s complete one coffee and increment a shared counter.
- **Question of the night:** a 10-prompt editable deck (`src/game/questions.ts`). Partner answers stay hidden until you have answered yourself. "Next question" clears answers.
- **Original synthesized sound effects** (Web Audio, no files or licences): pop, chime, tap, bell. Mutable from the menu and remembered per device.
- New endpoint `POST /api/world/coop`; the sync response now carries a `coop` snapshot (no extra polling).
- Garden tree sprites for all stages (`src/game/coop-art.ts`); lantern flicker with per-lamp phase; co-op celebration bursts on both screens.
- Tests: `tests/unit/coop.test.ts`, `tests/unit/i18n.test.ts`, `tests/integration/m008-coop-api.mjs`, `tests/integration/m008-browser.mjs`.

### Changed
- Gallery memory titles/details and the Midnight story remain Tunisian; menus, controls, status/error messages and system metadata are English.
- Enter no longer steals focus while typing an answer or journal entry.
- Input validation runs before the presence check on co-op answers.
- The garden trunk tile is solid.

### Not changed (protected)
- Midnight countdown, reveal timing, rehearsal rules, keepsake key, castle access rules, replay, invitation login, sessions, chat, journal, presence sync and the database schema (no migration; co-op state uses the existing `world_state` table).

### Known limitations
- Ambient music not included (no licensed track yet). Sound effects only.
- The mobile garden card can cover part of the café building; a compact mobile layout is the next task.
- "Gift a flower" and the quiet viewpoint are not implemented (cut for this release; see ROADMAP).

### GitHub Deploy Preview
- Adds a preview-build-only visual rehearsal (`/rehearsal-preview`) using the actual game, countdown, fireworks and gallery with a fully isolated in-memory demo transport. No login, live data or DB required. Production keeps its fixed event and the preview route is disabled.
