// M008 two-session co-op verification against a disposable localhost database.
// Creates a random schema in arena_test, applies the committed migration, starts `next start`,
// and drops everything at the end. Never touches app_db or production data.
// Run: SWY_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/arena_test node tests/integration/m008-coop-api.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";

const adminUrl = new URL(process.env.SWY_TEST_DATABASE_URL || "");
assert(["127.0.0.1", "localhost"].includes(adminUrl.hostname) && adminUrl.pathname === "/arena_test", "Use dedicated localhost arena_test");
const schema = "coop_test_" + randomBytes(6).toString("hex");
const port = Number(process.env.SWY_TEST_PORT || 3319);
const base = `http://127.0.0.1:${port}`;
const secret = randomBytes(32).toString("hex");
const codes = { host: randomBytes(16).toString("hex"), guest: randomBytes(16).toString("hex") };
const cookies = {};
const results = [];
let child = null;
let logs = "";

const admin = new pg.Client({ connectionString: adminUrl.href });
await admin.connect();
await admin.query(`create schema ${schema}`);
const schemaUrl = new URL(adminUrl.href);
schemaUrl.searchParams.set("options", `-c search_path=${schema}`);
const db = new pg.Client({ connectionString: schemaUrl.href });
await db.connect();
await db.query(readFileSync("netlify/database/migrations/0000_create_world_tables.sql", "utf8"));

const pass = (name) => {
  results.push(name);
  console.log("PASS " + name);
};

async function launch() {
  logs = "";
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: {
      ...process.env,
      DATABASE_URL: schemaUrl.href,
      SESSION_SECRET: secret,
      INVITE_CODE_HOST: codes.host,
      INVITE_CODE_GUEST: codes.guest,
      COOKIE_SECURE: "false",
      MIDNIGHT_REHEARSAL: "false",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (x) => (logs += x));
  child.stderr.on("data", (x) => (logs += x));
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(base + "/api/health")).ok) return;
    } catch {}
    await sleep(200);
  }
  throw new Error("server failed to start\n" + logs);
}

async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill("SIGTERM");
    await exit;
  }
  child = null;
}

async function call(role, method, path, body) {
  const headers = { "content-type": "application/json" };
  if (role && cookies[role]) headers.cookie = cookies[role];
  const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}

async function login(role) {
  const r = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: codes[role] }),
  });
  assert.equal(r.status, 200, `${role} login`);
  const raw = r.headers.getSetCookie().find((c) => c.startsWith("swy_session="));
  assert(raw, "session cookie issued");
  cookies[role] = raw.split(";")[0];
}

// Presence positions taken from the map: garden interior, café doorway, plaza.
const AT = {
  garden: { x: 10 * 16, y: 8 * 16, zone: "garden" },
  cafe: { x: 12 * 16, y: 21 * 16, zone: "cafe" },
  plaza: { x: 29 * 16, y: 24 * 16, zone: "plaza" },
};
async function place(role, where) {
  const p = AT[where];
  const r = await call(role, "POST", "/api/world/sync", { x: p.x, y: p.y, dir: "down", moving: false, pose: "none", zone: p.zone, sinceMsg: 0 });
  assert.equal(r.status, 200, `${role} sync`);
  return r.data;
}
const coop = (role, action, text) => call(role, "POST", "/api/world/coop", text === undefined ? { action } : { action, text });

try {
  // --- bootstrap: both players log in (invitation seeding happens on first login)
  await launch();
  await login("host");
  await login("guest");
  pass("two independent invitation sessions issued");

  // --- auth + validation
  assert.equal((await call(null, "POST", "/api/world/coop", { action: "plant" })).status, 401);
  pass("co-op endpoint rejects anonymous calls");
  assert.equal((await call("host", "POST", "/api/world/coop", { action: "explode" })).status, 400);
  assert.equal((await call("host", "POST", "/api/world/coop", { action: "answer", text: "x".repeat(201) })).status, 400);
  pass("unknown actions and over-long answers are rejected");

  // --- sync exposes the shared snapshot (no extra polling endpoint needed)
  let s = await place("host", "garden");
  assert(s.coop && typeof s.coop.garden.stage === "number" && s.coop.question.total >= 8, "sync includes coop snapshot");
  assert.equal(s.coop.garden.stage, 0);
  pass("sync response carries the co-op snapshot with empty garden");

  // --- zone enforcement: watering from the plaza is refused
  await place("host", "plaza");
  let r = await coop("host", "plant");
  assert.equal(r.status, 409, "plant outside garden refused");
  pass("planting outside the garden is refused by the server");

  // --- planting (solo) and first shared watering
  await place("host", "garden");
  await place("guest", "garden");
  r = await coop("host", "plant");
  assert.equal(r.status, 200);
  assert.equal(r.data.snapshot.garden.stage, 1);
  assert.equal(r.data.completed, false);
  r = await coop("host", "water");
  assert.equal(r.status, 200);
  assert.equal(r.data.completed, false, "one watering alone does not grow the tree");
  assert.equal(r.data.snapshot.garden.mine, true);
  s = await place("guest", "garden");
  assert.equal(s.coop.garden.partner, true, "guest sees host is waiting");
  pass("planting is solo and a single watering waits for the partner");

  r = await coop("guest", "water");
  assert.equal(r.data.completed, true, "second watering completes the shared step");
  assert.equal(r.data.snapshot.garden.stage, 2);
  s = await place("host", "garden");
  assert.equal(s.coop.garden.stage, 2, "both screens read the same stage");
  pass("shared watering grows the tree for both players");

  // --- persistence across a server restart (refresh / redeploy / reconnect)
  await stop();
  await launch();
  await login("host");
  s = await place("host", "garden");
  assert.equal(s.coop.garden.stage, 2, "stage survives a restart");
  pass("garden growth persists across a server restart");

  // --- concurrency: simultaneous presses complete exactly once
  const [a, b] = await Promise.all([coop("host", "water"), coop("guest", "water")]);
  assert.equal([a, b].filter((x) => x.data.completed).length, 1, "exactly one press completes the step");
  assert.equal([a, b].find((x) => x.data.completed).data.snapshot.garden.stage, 3);
  pass("simultaneous waterings are serialized: one completion, no double growth");

  // --- coffee: complementary roles, counted once, no chat sent
  const msgsBefore = (await db.query("select count(*)::int as n from messages")).rows[0].n;
  await place("host", "cafe");
  await place("guest", "cafe");
  r = await coop("host", "coffee");
  assert.equal(r.data.completed, false);
  r = await coop("guest", "coffee");
  assert.equal(r.data.completed, true);
  assert.equal(r.data.snapshot.coffee.count, 1);
  const msgsAfter = (await db.query("select count(*)::int as n from messages")).rows[0].n;
  assert.equal(msgsAfter, msgsBefore, "co-op actions never create chat messages");
  pass("café coffee completes with both roles and never posts chat on anyone's behalf");

  // --- question of the night: answers hidden until both reply
  r = await coop("host", "answer", "  Ma n7ebch nkoun wa7di fel lyoum  \u0007");
  assert.equal(r.status, 200);
  assert.equal(r.data.snapshot.question.mine, "Ma n7ebch nkoun wa7di fel lyoum", "control chars removed, text trimmed");
  s = await place("guest", "cafe");
  assert.equal(s.coop.question.revealed, false);
  assert.equal(s.coop.question.partner, null, "guest must not see host answer before replying");
  pass("question answers stay hidden until the partner has replied");

  r = await coop("guest", "answer", "Iyeh, bel 3echa 💗");
  assert.equal(r.data.snapshot.question.revealed, true);
  assert.equal(r.data.snapshot.question.partner, "Ma n7ebch nkoun wa7di fel lyoum");
  s = await place("host", "cafe");
  assert.equal(s.coop.question.partner, "Iyeh, bel 3echa 💗");
  pass("both answers are revealed to both players after both replied");

  r = await coop("guest", "nextQuestion");
  assert.equal(r.data.snapshot.question.index, 1);
  assert.equal(r.data.snapshot.question.mine, null);
  pass("next question resets answers for the shared deck");

  // --- answering needs the café, and empty answers are refused
  await place("host", "plaza");
  assert.equal((await coop("host", "answer", "hello")).status, 409);
  await place("host", "cafe");
  assert.equal((await coop("host", "answer", "   ")).status, 400);
  pass("answers need the café and blank answers are refused");

  // --- the stored state is plain rows in world_state, no schema change
  const keys = (await db.query("select key from world_state order by key")).rows.map((x) => x.key);
  assert.deepEqual(keys, ["coop:coffee", "coop:garden", "coop:question"]);
  pass("co-op state uses the existing world_state table (no migration)");

  // --- sync remains a single round trip per tick (no extra polling endpoint required)
  const t0 = Date.now();
  for (let i = 0; i < 20; i++) await place("host", "cafe");
  console.log(`info 20 sync ticks took ${Date.now() - t0} ms on localhost`);
  pass("sync stays responsive under repeated ticks");

  console.log(`\n${results.length} checks passed.`);
} catch (e) {
  console.error("FAILED:", e?.message ?? e);
  console.error("--- server log tail ---\n" + logs.slice(-2000));
  process.exitCode = 1;
} finally {
  await stop();
  await db.query(`drop schema if exists ${schema} cascade`).catch(() => {});
  await db.end().catch(() => {});
  await admin.end().catch(() => {});
}
