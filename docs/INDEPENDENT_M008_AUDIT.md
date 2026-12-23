# Independent review — 23 December 2026

Base: `MrGammoudi123/somewhere-with-you` main at `5ceb4c84008652e988cc9b4e2ddff096682fc5c3`.
Candidate: `game-audit-and-direction.zip` (SHA256 `45e5330cd2b11295eba4277cb8820a2883924014ad35d440e2f1955f1d8c2f7c`).

## Integration
The ZIP is an overlay of the existing project, not a different engine. Compared every file with main. Restored the original package-lock.json (package.json is byte-identical), kept the existing Netlify database migration and lazy database adapter, updated the old browser regression selectors to the actual Tunisian labels, and made the first movement assertion wait for synchronized movement instead of a fixed short key press. Updated stale README feature status. Added an optional Chromium executable override to the new browser test for repeatability. No dependency versions or game source were changed in the initial audit. A separate visual-review transport was then added for the requested GitHub Deploy Preview. No production DB or GitHub write performed.

## Independent results
* Node 24.24.0: npm ci with the original lock (install hooks disabled), next type generation, TypeScript, production build PASS.
* 45/45 unit tests PASS.
* PostgreSQL 16.16 in a disposable local database: 16/16 M008 two-player API checks PASS. The persistent tree, simultaneous watering, coffee, hidden/revealed answers, validation and restart persistence were tested.
* Original invitation regression 10/10 PASS, including preserved existing user IDs, sessions, Journal, and old invitations rejected.
* Chromium two independent browser sessions plus mobile emulation: 7/7 M008 browser checks PASS. Screenshots in the delivered integrated ZIP are local test fixtures, not personal data.

## Limits and visual review
* The actual authored upgrade adds localized screens, shared garden growth in six stages, coffee actions, shared questions, UI sound effects, and lantern flicker. It is not a full visual remake: the underlying island, art and camera remain broadly the same. Pizza making, a home interior, a cinema, music, and other planned activities are not completed by this ZIP.
* The mobile activity card can obscure the café background; characters can appear behind existing roof/pond art at the test fixture positions. Browser emulation is not a physical phone test. Audio quality was not auditioned.
* The new server action checks the stored zone, but the existing sync endpoint accepts client-provided non-gallery zones. This is not a strong anti-cheat boundary. The owner should consider deriving zone server-side for co-op if stronger enforcement is desired.
* No Netlify deploy, remote-network or real device test. Do not treat the archive as production-approved.

## Existing-feature browser regression (independent)
Initial legacy browser-test attempts encountered an outdated/ambiguous localized lock label and a short input timing issue while running in parallel. After updating only test selectors and the input wait, both were rerun individually, leaving the game source intact:
* M007.1 Castle Library: **PASS**. Verified pre-midnight lock and forged-position rejection, separate sessions and shared Journal, solo Host unlock at midnight, late Guest touch entry, room synchronization and reconnect, all three independent frames, mobile movement, isolated replay and preserved state.
* M007 Midnight: **PASS**. Verified both bridge lanterns, same authoritative countdown despite skewed clock, keyboard path from bridge to hill, refresh/reconnect, fireworks reveal for both, local-only replay, preserved journal and live time unchanged.
* Both suites exited 0. Actual test screenshots are included in the separately delivered integrated ZIP.
