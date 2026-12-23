# M008 test results (observed, local)

Environment: Windows-compatible Node 22 project, PostgreSQL 15 on localhost, Next.js 16.4.6 production build, Chromium 131 (Playwright 1.49) on Linux. No production data was touched; every integration test uses a random schema in a disposable `arena_test` database and drops it afterwards.

## Static checks
- `npx next typegen` — pass
- `npm exec tsc -- --noEmit` — pass
- `npm run build` — pass (all API routes incl. `/api/world/coop` built)
- `npx vitest run` — **45 / 45 unit tests pass** (6 files: map, invitation-config, gallery, midnight, coop, i18n)

## Two-session API test (`tests/integration/m008-coop-api.mjs`)
16 / 16 checks passed, including:
- two independent invitation sessions; anonymous calls rejected (401)
- planting outside the garden refused (409); invalid input refused (400)
- single watering waits for the partner; shared watering completes the stage
- garden stage persists across a **server restart**
- simultaneous presses from both players complete exactly once
- café coffee completes with both roles; **no chat message is created** by co-op actions
- question answers hidden until the partner replies, then revealed to both
- co-op state stored in the existing `world_state` table (no migration)

## Two-browser rehearsal (`tests/integration/m008-browser.mjs`)
7 / 7 checks passed: Arabizi gate renders; both sessions complete gate + creator; garden planted and watered together (stage 2 in DB); café coffee + question answered; mobile 390×844 touch session renders; **no uncaught page errors or console errors** across all sessions.

## Screenshots (`docs/screenshots/`)
01 gate · 02 empty garden · 03/04 growing garden (host/guest) · 05 café coffee · 06 question waiting · 07/08 question revealed · 09 mobile garden.

Observed issues, honestly recorded:
- Emoji render as boxes in the headless Linux sandbox because it has no emoji font. This is an environment limitation; emoji display normally on Windows/Android/iOS. Not verified on a real device.
- On a 390 px phone the garden/café card overlaps part of the café building. Logged as the next UI task.
- Two-device, cross-network and live Netlify verification was **not** performed in this environment.

## Re-run commands
```
npx vitest run
SWY_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/arena_test node tests/integration/m008-coop-api.mjs
SWY_PLAYWRIGHT_MODULE=<path-to>/playwright SWY_TEST_DATABASE_URL=... node tests/integration/m008-browser.mjs
```
