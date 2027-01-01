#!/usr/bin/env bash
# Invoked explicitly on a staged production build. Never uses the real database or invitation codes.
set -euo pipefail
test "${VERCEL_ENV:-}" = production
test -f confidential/client/companion.ts
node scripts/verify-m020.mjs
# Tests refer only to public source and assertions; suppress content-bearing failure traces.
if ! ./node_modules/.bin/vitest run tests/unit/m020-family.test.ts tests/unit/m020-hooks.test.ts tests/unit/bookshop-coop.test.ts >/tmp/m020-unit-staged.log 2>&1; then
  echo "[m020 qa] Unit regression failed"; exit 1
fi
echo "[m020 qa] Unit and Bookshop regressions passed"
WORK=$(mktemp -d /tmp/swy-stage-XXXX)
cleanup(){ if [ -n "${SERVER:-}" ]; then kill "$SERVER" 2>/dev/null || true; fi; if [ -n "${PGB:-}" ]; then pguser "$PGB/pg_ctl" -D "$WORK/data" stop -m fast >/dev/null 2>&1 || true; fi; rm -rf "$WORK"; }
trap cleanup EXIT
# Dependencies are installed into a disposable directory, not shipped with the app.
python3 -m pip install --disable-pip-version-check --quiet --target "$WORK/python" 'pgserver==0.1.4' 'playwright==1.56.0' >"$WORK/install.log" 2>&1 || { echo "[m020 qa] Test runner unavailable"; exit 1; }
(cd "$WORK" && npm --cache "$WORK/npm" pack @sparticuz/chromium@141.0.0 --silent && tar -xzf sparticuz-chromium-141.0.0.tgz) >"$WORK/chrome.log" 2>&1 || { echo "[m020 qa] Browser dependency unavailable"; exit 1; }
node - "$WORK" <<'JS'
const fs=require("node:fs"),z=require("node:zlib"),path=require("node:path");
const dir=process.argv[2];
for(const [source,dest] of [["chromium.br","chromium"],["swiftshader.tar.br","swiftshader.tar"],["al2023.tar.br","al2023.tar"],["fonts.tar.br","fonts.tar"]]){
 fs.writeFileSync(path.join(dir,dest),z.brotliDecompressSync(fs.readFileSync(path.join(dir,"package/bin",source))),{mode:0o755});
}
JS
tar -xf "$WORK/swiftshader.tar" -C "$WORK"
mkdir -p "$WORK/al2023" "$WORK/fonts"
tar -xf "$WORK/al2023.tar" -C "$WORK/al2023"
tar -xf "$WORK/fonts.tar" -C "$WORK/fonts"
export FONTCONFIG_PATH="$WORK/fonts"
PGB="$WORK/python/pgserver/pginstall/bin"
export SWY_QA_PG_BIN="$PGB" SWY_QA_CHROME="$WORK/chromium"
export LD_LIBRARY_PATH="$WORK:$WORK/python/pgserver/pginstall/lib:${LD_LIBRARY_PATH:-}" PYTHONPATH="$WORK/python"
# Every data access below targets a newly created local server, never the Vercel database.
export DATABASE_URL="postgresql://postgres@127.0.0.1:55439/app_db" SESSION_SECRET="qa-only-isolated-2027-9f5d8b" COOKIE_SECURE=false
export INVITE_CODE_HOST=QA-HOST-TEST-2027 INVITE_CODE_GUEST=QA-GUEST-TEST-2027 INVITE_CODE_SISTER=QA-KID-TEST-2027
export PLAYER_HOST_NAME=QAHost PLAYER_GUEST_NAME=QAGuest PLAYER_SISTER_NAME=QAChild RELATIONSHIP_START_DATE=2026-06-01
export SWY_M020_PREVIEW=false SWY_VISUAL_PREVIEW=false MIDNIGHT_REHEARSAL=false
unset SWY_RELEASE_KEY_009 SWY_RELEASE_KEY_0091 SWY_M012_PRIVATE_LINES SWY_M014_PREVIEW_KEY
# Vercel builders may run as root; postgres refuses root. Use only a disposable local account.
pguser() {
  if [ "$(id -u)" = 0 ]; then
    if command -v runuser >/dev/null; then
      runuser -u nobody -- env LD_LIBRARY_PATH="$LD_LIBRARY_PATH" "$@"
    elif command -v setpriv >/dev/null; then
      setpriv --reuid=65534 --regid=65534 --clear-groups env LD_LIBRARY_PATH="$LD_LIBRARY_PATH" "$@"
    else
      echo "[m020 qa] Non-root database runner unavailable"; return 1
    fi
  else
    "$@"
  fi
}
mkdir -p "$WORK/data"
chmod 755 "$WORK"
touch "$WORK/postgres.log"
if [ "$(id -u)" = 0 ]; then chown -R 65534:65534 "$WORK/data" "$WORK/postgres.log"; fi
pguser "$PGB/initdb" --no-locale --encoding=UTF8 -D "$WORK/data" -U postgres -A trust >"$WORK/db.log" 2>&1 || { echo "[m020 qa] Local test database initialization failed"; tail -8 "$WORK/db.log"; exit 1; }
pguser "$PGB/pg_ctl" -D "$WORK/data" -o "-p 55439 -h 127.0.0.1 -c unix_socket_directories=''" -l "$WORK/postgres.log" start >/dev/null
"$PGB/createdb" -h 127.0.0.1 -p 55439 -U postgres app_db
./node_modules/.bin/drizzle-kit push --schema=./src/db/schema.ts --dialect=postgresql --url="$DATABASE_URL" --force >"$WORK/schema.log" 2>&1 || { echo "[m020 qa] Synthetic schema setup failed"; exit 1; }
# The existing approved manual release has passed. Never change the real release row.
"$PGB/psql" -h 127.0.0.1 -p 55439 -U postgres -d app_db -q -c "insert into world_state(key,value) values ('m007:2027:manual-start', to_jsonb((extract(epoch from now())*1000-7200000)::bigint))"
./node_modules/.bin/next start -H 127.0.0.1 -p 3120 >"$WORK/server.log" 2>&1 & SERVER=$!
for i in $(seq 1 40); do if curl -fsS http://127.0.0.1:3120/api/health >/dev/null 2>&1; then break; fi; sleep 1; done
curl -fsS http://127.0.0.1:3120/api/health >/dev/null || { echo "[m020 qa] Local server unavailable"; exit 1; }
if ! python3 tests/staging/m020-api.py >"$WORK/api.log" 2>&1; then
  grep '^\[m020 qa\] PASS ' "$WORK/api.log" || true
  grep "^AssertionError:" "$WORK/api.log" | head -2 | cut -c1-200 || true
  echo "[m020 qa] Restored API rehearsal failed; no release"; exit 1
fi
grep '^\[m020 qa\] PASS ' "$WORK/api.log"
if ! LD_LIBRARY_PATH="$WORK/al2023/lib:$LD_LIBRARY_PATH" python3 tests/staging/m020-live.py >"$WORK/test.log" 2>&1; then
  grep '^\[m020 qa\] PASS ' "$WORK/test.log" || true
  # Print only failure category/known non-sensitive infrastructure labels.
  grep -E '^(playwright\._impl\._errors\.[A-Za-z]+:|AssertionError:)|error while loading shared libraries|waiting for locator\("#code"\)|BrowserType.launch:|has been closed|Timeout [0-9]+ms exceeded' "$WORK/test.log" | head -8 | cut -c1-200 || true
  echo "[m020 qa] Protected three-session rehearsal failed; no release"; exit 1
fi
grep '^\[m020 qa\] PASS ' "$WORK/test.log"
echo "[m020 qa] Protected three-session rehearsal passed"
