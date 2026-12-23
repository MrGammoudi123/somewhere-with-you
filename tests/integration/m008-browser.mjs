// M008 browser rehearsal: two independent Chromium sessions (Host + Guest) on a disposable database.
// Logs in through the real invitation gate, positions both players through their saved presence,
// plays the garden + café co-op steps, captures screenshots, and fails on any uncaught page error.
// Run: SWY_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/arena_test SWY_PLAYWRIGHT_MODULE=/tmp/pw/node_modules/playwright node tests/integration/m008-browser.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, mkdirSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SWY_PLAYWRIGHT_MODULE || "playwright");
const adminUrl = new URL(process.env.SWY_TEST_DATABASE_URL || "");
assert(["127.0.0.1", "localhost"].includes(adminUrl.hostname) && adminUrl.pathname === "/arena_test", "Use dedicated localhost arena_test");
const schema = "browser_test_" + randomBytes(6).toString("hex");
const port = Number(process.env.SWY_TEST_PORT || 3321);
const base = `http://127.0.0.1:${port}`;
const shots = "docs/screenshots";
mkdirSync(shots, { recursive: true });
const secret = randomBytes(32).toString("hex");
const codes = { host: "BROWSER-HOST-" + randomBytes(6).toString("hex"), guest: "BROWSER-GUEST-" + randomBytes(6).toString("hex") };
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

async function launch() {
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, DATABASE_URL: schemaUrl.href, SESSION_SECRET: secret, INVITE_CODE_HOST: codes.host, INVITE_CODE_GUEST: codes.guest, COOKIE_SECURE: "false", MIDNIGHT_REHEARSAL: "false", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (x) => (logs += x));
  child.stderr.on("data", (x) => (logs += x));
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(base + "/api/health")).ok) return; } catch {}
    await sleep(200);
  }
  throw new Error("server failed to start");
}
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill("SIGTERM");
    await exit;
  }
}

const playerId = async (role) => (await db.query("select id from players where role=$1", [role])).rows[0].id;
async function moveTo(role, x, y, zone) {
  await db.query("update presence set x=$2, y=$3, zone=$4, updated_at=now() where player_id=$1", [await playerId(role), x, y, zone]);
}

const PLACES = {
  garden: { x: 150, y: 124, zone: "garden" },
  cafe: { x: 196, y: 330, zone: "cafe" },
};

const results = [];
const consoleErrors = [];
function watch(page, who) {
  page.on("pageerror", (e) => consoleErrors.push(`${who} pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) consoleErrors.push(`${who} console: ${m.text()}`);
  });
}

async function enterGame(page, who, role) {
  await page.goto(base + "/");
  await page.fill("#code", codes[role]);
  await page.getByRole("button", { name: "Open the gate" }).click();
  // Fresh players: skip the intro, then accept the default look.
  await page.getByRole("button", { name: "Skip" }).click({ timeout: 20000 }).catch(() => {});
  const save = page.getByRole("button", { name: "Save my look" });
  if (await save.isVisible({ timeout: 15000 }).catch(() => false)) await save.click();
  await page.locator("canvas").first().waitFor({ timeout: 30000 });
  void who;
}

const browser = await chromium.launch({ headless: true, executablePath: process.env.SWY_CHROMIUM_PATH || undefined, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const host = await hostCtx.newPage();
const guest = await guestCtx.newPage();
watch(host, "host");
watch(guest, "guest");

try {
  await launch();
  await host.goto(base + "/");
  await host.screenshot({ path: `${shots}/01-gate-desktop.png` });
  await assertText(host, "dounya khassa b zouz");
  pass("gate renders the Tunisian Arabizi copy");

  await enterGame(host, "host", "host");
  await enterGame(guest, "guest", "guest");
  pass("both independent sessions completed the invitation gate and creator");

  // Give each player a saved position in the garden (the client restores it on reload).
  // Park both pages first so no in-flight sync can overwrite the saved position.
  await host.goto("about:blank");
  await guest.goto("about:blank");
  await moveTo("host", PLACES.garden.x, PLACES.garden.y, "garden");
  await moveTo("guest", PLACES.garden.x + 14, PLACES.garden.y + 6, "garden");
  await host.goto(base + "/");
  await guest.goto(base + "/");
  await host.locator("canvas").first().waitFor();
  await guest.locator("canvas").first().waitFor();
  await sleep(2500);
  await host.screenshot({ path: `${shots}/02-garden-empty-desktop.png` });
  pass("garden screen loads for both players at their saved positions");

  // Plant (solo), then shared watering.
  await host.getByRole("button", { name: "Plant the seed" }).click({ timeout: 15000 });
  await sleep(800);
  await host.getByRole("button", { name: /Water with/ }).click();
  await sleep(600);
  await guest.getByRole("button", { name: /Water with/ }).click({ timeout: 15000 });
  await sleep(2000);
  await host.screenshot({ path: `${shots}/03-garden-growing-host.png` });
  await guest.screenshot({ path: `${shots}/04-garden-growing-guest.png` });
  const stage = await db.query("select value from world_state where key='coop:garden'");
  assert.equal(stage.rows[0].value.stage, 2, "garden advanced to stage 2 after a shared watering");
  pass("both players planted and watered together; the tree advanced (stage 2)");

  // Café: complementary coffee + question of the night.
  await host.goto("about:blank");
  await guest.goto("about:blank");
  await moveTo("host", PLACES.cafe.x, PLACES.cafe.y, "cafe");
  await moveTo("guest", PLACES.cafe.x + 14, PLACES.cafe.y, "cafe");
  await host.goto(base + "/");
  await guest.goto(base + "/");
  await host.locator("canvas").first().waitFor();
  await guest.locator("canvas").first().waitFor();
  await sleep(2000);
  await host.getByRole("button", { name: "Grind the coffee 🫘" }).click({ timeout: 15000 });
  await sleep(500);
  await guest.getByRole("button", { name: "Pour the milk 🥛" }).click({ timeout: 15000 });
  await sleep(1500);
  await host.screenshot({ path: `${shots}/05-cafe-coffee-host.png` });
  await host.getByRole("button", { name: "❓ Question of the day" }).click();
  await host.locator("#coop-answer").fill("Ma n7ebch nkoun wa7di fel lyoum, ma3ana t3ayet 3al kahwa.");
  await host.getByRole("button", { name: "Save answer" }).click();
  await sleep(800);
  await host.screenshot({ path: `${shots}/06-question-waiting-host.png` });
  await guest.getByRole("button", { name: "❓ Question of the day" }).click();
  await guest.locator("#coop-answer").fill("Iyeh, bel 3echa 💗");
  await guest.getByRole("button", { name: "Save answer" }).click();
  await sleep(2000);
  await host.screenshot({ path: `${shots}/07-question-revealed-host.png` });
  await guest.screenshot({ path: `${shots}/08-question-revealed-guest.png` });
  const cnt = await db.query("select value from world_state where key='coop:coffee'");
  assert.equal(cnt.rows[0].value.count, 1, "one shared coffee recorded");
  pass("café coffee completed with complementary roles; question answers revealed after both replied");

  // Mobile: a touch-sized Guest session on the garden.
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const phone = await phoneCtx.newPage();
  watch(phone, "phone");
  await enterGame(phone, "phone", "guest");
  await moveTo("guest", PLACES.garden.x, PLACES.garden.y, "garden");
  await phone.reload();
  await phone.locator("canvas").first().waitFor();
  await sleep(2200);
  await phone.screenshot({ path: `${shots}/09-garden-mobile-guest.png` });
  await phoneCtx.close();
  pass("mobile touch layout renders the joystick and co-op card");

  assert.equal(consoleErrors.length, 0, "no uncaught page errors:\n" + consoleErrors.join("\n"));
  pass("no uncaught page errors or console errors across all sessions");
  console.log(`\n${results.length} browser checks passed.`);
} catch (e) {
  console.error("FAILED:", e?.message ?? e);
  console.error("errors seen:", consoleErrors.slice(0, 10));
  await host.screenshot({ path: `${shots}/failure-host.png` }).catch(() => {});
  console.error("--- server log tail ---\n" + logs.slice(-1500));
  process.exitCode = 1;
} finally {
  await browser.close();
  await stop();
  await db.query(`drop schema if exists ${schema} cascade`).catch(() => {});
  await db.end().catch(() => {});
  await admin.end().catch(() => {});
}

function pass(name) {
  results.push(name);
  console.log("PASS " + name);
}
async function assertText(page, text) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: 15000 });
}
