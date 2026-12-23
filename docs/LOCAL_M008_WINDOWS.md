# Test the merged M008 candidate on Windows

1. Extract the ZIP to a new folder. Keep the old project untouched.
2. Open CMD in the new folder. Run `npm ci` and wait for it to finish.
3. Copy your existing *local test* `.env` into the new folder (not into Git). Keep the database URL pointed at a disposable localhost test DB that already has the original schema, not a production Netlify database. Use the same local test invitation codes. This release introduces no schema migration.
4. Run `npm run dev -- --hostname 127.0.0.1 --port 3002`.
5. Open `http://127.0.0.1:3002` in normal and incognito sessions using the two different test invitation codes. Try garden planting/watering and the café from both sessions.
6. The live countdown remains fixed at midnight Tunisia on 1 January 2027. For the optional 60-second rehearsal, follow `M007_MIDNIGHT.md` and use a separate disposable local database only.

Never copy the local `.env`, test credentials, raw Instagram conversation or personal photos to GitHub. This archive is for local review; it has not been deployed to Netlify. Do not run `scripts/publish-to-github.sh`.
