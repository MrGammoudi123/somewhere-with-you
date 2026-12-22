# Roadmap — Somewhere With You

Release target: **Dec 31 2026**. Rule: every mission ships *working functionality plus evidence*. If something threatens the finale, it is cut.

Legend: ✅ done & evidenced · 🟡 partly done · ⬜ not started · ❌ cut

## Current status — 22 December 2026

**Built:** Pixel-art island, keyboard and touch controls, two-player movement sync, chat, couple interactions, and a persistent shared journal. The invitation-login fix is included: changing invitation codes updates only the stored invitation hashes and preserves player IDs and saved data. Host and guest login, rejection of old/invalid codes, and data preservation were [tested locally on PostgreSQL](INVITATION_TEST_RESULTS.md). The live Arena preview and the owner's Windows login have not been verified. The offline Midnight prototype is separate; its finale is not integrated here.

**Next, in order:**
1. **Local smoke test:** Start this version against a fresh local test database. Open Host and Guest in separate browser sessions and check that both can log in, see each other move, and keep journal entries after refresh.
2. **Build the multiplayer Midnight finale (M007):** Shared countdown, midnight reveal and replay. Keep the bridge meeting and finale ahead of optional extras.
3. **Find and verify free private hosting:** Validate the server and persistent PostgreSQL under the free tier without exposing private data. Test access, touch controls, sync and reconnect from two real devices on different networks. Rehearse the finale before launch.

Café activities, the furnished home and cinema are later work. This repo hosts the source code; it is not a live game deployment.

## Priority tiers
- **P0 (must ship):** invitation access, two players moving together, bridge meeting, plaza, Midnight Hill finale w/ countdown + fireworks + personal message + replay, persistence, mobile+desktop controls, hug/hold hands/sit/wave, chat.
- **P1:** café questions, shared tree, journal, scheduled letters, synced cinema, home decoration, gifts, dancing.
- **P2:** voice chat, drawing game, sleeping, carrying, more seasons.

## Missions

### M001 — Project foundation (Dec 22) ✅
- [x] Repository structure, docs set (design, art bible, architecture, security, release checklist)
- [x] Stack decision records (ADR-001 … ADR-003)
- [x] CI workflow (typecheck, unit tests, build) — `.github/workflows/ci.yml`
- [x] Database schema + auth foundation
- [ ] Hosting smoke test on a verified free, private target

### M002 — Core engine (Dec 23) 🟡 *(pulled forward)*
- [x] Rendering, camera follow + zoom per device, depth sorting
- [x] Tile collision (feet hitbox), reachability unit tests for all 7 locations
- [x] Map loading (deterministic map module; Tiled JSON import still to do)
- [x] Mobile joystick + keyboard controls
- [ ] Real-device performance pass (low-end Android, iPad)

### M003 — Multiplayer (Dec 24) 🟡 *(pulled forward)*
- [x] Private two-person world, invitation auth, persistent sessions
- [x] Player sync (position, direction, pose, zone), partner presence, timeouts
- [x] Reconnect with back-off, state restored after refresh
- [ ] Prove with two real devices on two networks (checklist items 1, 2, 7)
- [ ] Decide whether to move transport to Colyseus (ADR-002 triggers)

### M004 — Visual world (Dec 25) 🟡
- [x] Original procedural pixel-art set: terrain, 11 prop types, 3 buildings, animated water, lighting
- [x] Character sheet generator with 3 hair styles + colours, 4-direction walk
- [ ] Hand-painted pass: interiors, café/cinema props, home furniture, UI kit
- [ ] Screenshot-based visual regression (`tests/visual`)

### M005 — Couple interactions (Dec 26) 🟡
- [x] Consent-based hug + hold hands with synchronized aligned poses
- [x] Sit, wave, emotes, chat bubbles
- [ ] Gifts, flowers, dancing (P1)

### M006 — Activities & persistence (Dec 27) 🟡
- [x] Shared journal (PostgreSQL)
- [ ] Café: two-seat table + personalised question deck
- [ ] Secret Garden: planted tree that grows by real dates
- [ ] Hidden letters + scheduled unlock (needs her/him private content file)
- [ ] Home interior + persistent furniture
- [ ] Synced cinema (video URL + playback clock)
- [ ] One co-op mini game (memory match)

### M007 — Midnight experience (Dec 28) ⬜  **← highest priority**
- [ ] Server-authoritative countdown to 2027-01-01T00:00 in the user's timezone
- [ ] Hill atmosphere shift as midnight approaches
- [ ] Fireworks (particles) + original music + personal message reveal
- [ ] Key-to-home ceremony
- [ ] Replay mode (`/replay`) if a disconnect happens
- [ ] Rehearsal clock override for QA

### M008 — QA (Dec 29) ⬜  · M009 — Release candidate (Dec 30) ⬜  · M010 — Launch (Dec 31) ⬜
See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## Cut-line (if time runs short, in this order)
1. Voice chat → text + emotes only
2. Drawing game, dancing, sleeping
3. Synced cinema → in-world "memory slideshow"
4. Home customisation → fixed furnished home
**Never cut:** the bridge meeting, Midnight Hill, replay, persistence.

## Operating budget decision
**$0/month.** No provider has been selected or validated. The paid tier previously suggested in ADR-003 is not approved; do not start a paid service.
