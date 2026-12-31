# M016 · Midnight Hill art review

Base candidate/m016-character-art at c7643667278672725a95ee0bff1edf7b7258aa56.
Only review files change. The original two painter files remain untouched.

## Play

From the repository root on Node 24, in a **non-production** checkout, run

```sh
npm ci
SWY_VISUAL_PREVIEW=true node review/m016/lab/build.mjs
python3 -m http.server 4173 --bind 127.0.0.1 --directory m016-out
```

Open http://127.0.0.1:4173/rehearsal-preview/ or open the generated index.html
in that subdirectory directly. Never copy this output to the live public directory.
The static review build serves a dedicated entry at the rehearsal path. It instantiates
the actual createGame WorldScene, GameBridge, both demo adults, terrain, lighting,
camera zoom and collision functions. It does not launch the Next login or game HUD.
The normal Next rehearsal route and production bundle are unchanged.
The review uses the hill spawn from the integrated preview and the seven-month
winter fixture. It starts in daylight to make pixel comparisons easier. Dusk
changes only the hour. Controls are English. There is no story or multiplayer traffic.

Pause and select Original, M015 and M016 to compare the same frame and camera.
Close changes magnification. Tap nearby open ground to walk or run, cycle direction
with Front, select a pose or press Replay for the 14.2 s sequence. Movement is
limited to the immediate review area. The adults remain in place. Hug and Carried
demonstrate contact positions with a preview-only foreground arm. They do not
modify the game’s activities or infer private choreography.

## Integration after review

1. Leave the private release sealed here. In the authorized restored chapter only,
   substitute the new painter exports for the existing visual functions. Keep the
   original Looks, Growth, KidPose, 22×30 dimensions, bottom-centre origin and
   existing right-facing flip. Pass the real growth object and cream flag.
   Keep kidColors and mix identical. M016 caches by the full inherited palette.
2. The existing pose calls work directly. For extra frames call sample(action,
   elapsedMilliseconds, reducedMotion) from motion.ts using the chapter's existing
   action clock. Keep movement, ground contact, depth, transitions, hug targets
   and carrying offsets owned by the chapter. Do not run the review timeline there.
3. Keep the restored server authorization and January 1, 2027 00:15 Africa/Tunis
   release check ahead of any chapter asset delivery. Do not import the lab in
   GameView or any static production entry. Do not ship the comparison build,
   demo fixture, browser test or reference modules. Original and M015 share a
   texture prefix, so only the isolated bundler renames M015's prefix in memory.
4. Before promotion, test all actual growth inputs and private activities in an
   authorized isolated environment, verify the midnight event and lock responses,
   and inspect both real devices and the final server/static output. No deployment,
   merge, credentials, real player data or database work is part of this patch.

## QA checkpoint

```sh
npm run typecheck
npx vitest run --config review/m016/lab/vitest.config.mts
# Optional test dependency, Python Playwright with a Chromium browser
python3 review/m016/lab/browser.py
```

- The isolated esbuild build passed. Both production flags and missing review
  opt-in were rejected. The module graph excludes database, API and M014 story imports.
- TypeScript passed on the retrieved public sources. Vitest passed 258 tests
  across 25 suites including 5 new tests. Bounds coverage includes 16 legacy
  poses, three painted views, cream on/off and four growth and season samples.
  Only the initial growth values are authoritative. Later sizes are stress fixtures.
- The public source subset was fetched with the GitHub connector. A separate
  Next webpack review build on that subset passed. No M016 marker appeared in
  its static chunks. This did not exercise the full sealed deployment build.
- Chromium 158 with Phaser Canvas and touch emulation passed at 390×844, 844×390
  and 1366×768. Checked fixed positions across versions, both zoom levels,
  44 px minimum control heights, four directions, wave, hug, pause, movement
  and replay. Review captures include all 18 version/zoom/size combinations
  plus three hugs. The landscape name label is suppressed at close zoom.
- The silent video is a live 844×390 game canvas recording at normal 2× world
  zoom, encoded at 2× pixel size with nearest-neighbour scaling. The return
  leg now passes below the partner collision box before turning toward home.
  No physical device, Safari, GPU performance or live unlock claim.
- Resume by rebuilding this branch and reviewing the art before private integration.
  A hosted deployment was blocked by target verification. Use the offline file.
