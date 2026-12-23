# Review the M008 midnight finale before merge

Open Netlify's Deploy Preview URL for this pull request and append `/rehearsal-preview`. The route loads the real Phaser renderer, midnight overlay, fireworks and castle gallery, but uses a strictly in-memory demo transport and synthetic characters. It does not access any production account, database, chat, invitation, photos or actual event timer. It starts next to the library on Midnight Hill. Click **Start rehearsal**, wait 60 seconds, watch the finale, return to island and enter the library. Refresh to restart. This is a visual review, not a two-network multiplayer test. The regular root app retains its real fixed countdown for 1 Jan 2027 at 00:00 Tunisia.

The review route is injected at build time only when Netlify `CONTEXT=deploy-preview` (or explicit local `SWY_VISUAL_PREVIEW=true`). Production builds return Not Found for this route. Never set the local override in production. The preview transport fails closed; it has no live request fallback. It is safe to share only as a synthetic demonstration; the repository itself remains public.

For a local preview build: `SWY_VISUAL_PREVIEW=true npm run build` then `npm run start -- --hostname 127.0.0.1`. Use the review route rather than the root app; no database is needed for it. Use the existing local PostgreSQL rehearsal (M007 docs) for actual authenticated multiplayer testing.

Language review (owner feedback): English for all controls, menus, settings, system titles/status/errors, and the invitation/character-creation flow. Tunisian Arabizi remains the language of narrative captions, celebration, memories and question prompts; user-authored text is never translated. The visual demo is unchanged otherwise.
