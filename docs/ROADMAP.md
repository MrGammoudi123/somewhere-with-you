# Roadmap — Somewhere With You

Release target: **Dec 31 2026**. Rule: every mission ships *working functionality plus evidence*. If something threatens the finale, it is cut.

Legend: ✅ done & evidenced · 🟡 partly done · ⬜ not started · ❌ cut

## Current status — 22 December 2026

**Built:** Pixel-art island, keyboard and touch controls, two-player movement sync, chat, couple interactions, and a persistent shared journal. The invitation-login fix is included: changing invitation codes updates only the stored invitation hashes and preserves player IDs and saved data. Host and guest login, rejection of old/invalid codes, and data preservation were [tested locally on PostgreSQL](INVITATION_TEST_RESULTS.md). The owner reports successful Host/Guest login, shared movement and Journal on two browser sessions on one Windows PC. The offline Midnight prototype remains separate. This branch implements M007 in the existing multiplayer game; see [M007 rehearsal instructions](M007_MIDNIGHT.md) and [observed test results](M007_TEST_RESULTS.md).

**Next, in order:**
1. **M007 private review:** Follow the exact [local rehearsal steps](M007_MIDNIGHT.md), review the reveal, and supply/approve the private message.
2. **Verify on real devices:** Run two independent devices/networks and confirm the existing world and midnight sequence.
3. **Find and verify free private hosting (not started here):** Validate the server and persistent PostgreSQL under the free tier without exposing private data. Test access, touch controls, sync and reconnect from two real devices on different networks. Rehearse the finale before launch.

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

### M007 — Midnight experience (Dec 28) 🟡 **← private review pending**
- [x] Fixed server-authoritative countdown to 2027-01-01T00:00 Africa/Tunis (23:00 UTC on Dec 31)
- [x] Bridge halves and lantern-guided route; absence does not block event
- [x] Hill nightfall, quiet beat, deterministic pixel fireworks and neutral placeholder reveal
- [x] Symbolic keepsake key (no house unlock or home work)
- [x] Late memory and local-only Replay finale button (no shared replay side effects)
- [x] Explicit 60-second loopback-only rehearsal with disposable DB; in-memory flags
- [x] Local production build, 21 unit tests, invitation regression and two-session browser rehearsal passed ([evidence](M007_TEST_RESULTS.md))
- [ ] Owner approval of real message; optional original music; real-device/cross-network and live Arena verification

### M007.1 — Castle Library / Memory Gallery 🟡 **← private review pending**
- [x] Server-gated keepsake key and castle door east of Midnight Hill; either player can enter independently
- [x] Shared pixel-art library with local-only frame cards, keyboard/touch controls and return arch
- [x] Three neutral placeholders: Our Library, Our Pizza Recipe, Five Months, Five Years
- [x] Existing presence coordinates; no schema change or private content import
- [ ] Owner approval of photos, captions and final midnight message; physical devices and live Arena QA
- [Local Windows rehearsal](M007_1_MEMORY_GALLERY.md) · [Observed test results](M007_1_TEST_RESULTS.md)

### M008 — Tunisian voice, co-op island (Dec 28, this release) 🟡
- [x] Centralized Tunisian Arabizi copy in `src/lib/i18n.ts`; English controls/system UI, Tunisian narrative and questions; names and player messages untouched
- [x] Secret Garden co-op: solo planting, shared watering, 6 persistent growth stages ([tests](M008_TEST_RESULTS.md))
- [x] Café co-op: complementary coffee roles, shared counter, editable question-of-the-night deck with reveal-after-reply
- [x] Original synthesized sound effects with mute toggle (no audio files)
- [x] Two-session API test (16/16) and two-browser rehearsal (7/7) with screenshots
- [ ] Ambient music (needs an original or licensed track)
- [ ] Gift a flower / dancing (cut for this release)
- [ ] Quiet viewpoint under the stars (cut for this release)
- [ ] Compact mobile layout for co-op cards (overlaps café on 390 px)
- [ ] Real-device and cross-network verification; live Arena QA (not done here)

### M007.1 completion note: the castle library and midnight rules are unchanged by M008.

### M009 — QA (Dec 29) ⬜  · M010 — Release candidate (Dec 30) ⬜  · Launch (Dec 31) ⬜
See [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## Cut-line (if time runs short, in this order)
1. Voice chat → text + emotes only
2. Drawing game, dancing, sleeping
3. Synced cinema → in-world "memory slideshow"
4. Home customisation → fixed furnished home
**Never cut:** the bridge meeting, Midnight Hill, replay, persistence.

## Operating budget decision
**$0/month.** No provider has been selected or validated. The paid tier previously suggested in ADR-003 is not approved; do not start a paid service.
