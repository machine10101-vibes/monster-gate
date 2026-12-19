// A hunter who comes into view after another hunter laid down a lasting ground zone (Consecration) must still see
// it, where it lies, until it runs out. Ann casts while Bea is out of sight; Bea then walks up.
// Run: ROOT=<source tree> OUT=<dir> node agent-logs/remote-combat/late-zone.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp';
const PORT = Number(process.env.PORT || 4351);
const TAG = process.env.TAG || 'branch';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { SKILLS } = await import(`${ROOT}/src/data/skills.js`);

const ANN = { x: 47, z: 44 };
const FAR = { x: 47, z: 44 + 140 };
const NEAR = { x: 47, z: 44 + 7.5 };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

async function openHunter(token, name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', name, e.message));
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (name) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'paladin' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  return { ctx, page };
}
const place = (page, at, faceTo) => page.evaluate(({ at, faceTo }) => {
  const g = window.__game; const p = g.player;
  p.pos.x = at.x; p.pos.z = at.z; p.pos.y = g.world.heightAt(at.x, at.z);
  if (faceTo) { const yaw = Math.atan2(faceTo.x - at.x, faceTo.z - at.z); p.yaw = yaw; p.facing?.set?.(Math.sin(yaw), 0, Math.cos(yaw)); }
  g.mmo.view?.emitMove?.();
}, { at, faceTo });
/** Walk in small steps, as a hunter would, so World 1 takes every pose. */
async function walk(page, from, to, steps) {
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    await place(page, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u }, ANN);
    await sleep(160);
  }
}
const gameTime = (page) => page.evaluate(() => window.__game.time);
const zonesOn = (page) => page.evaluate(() => (window.__game.skillState?.clouds || []).map((c) => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2), t: +c.t.toFixed(1), holy: !!c.holy, mesh: !!c.mesh })));
const seenZones = (page) => page.evaluate(() => {
  const r = [...(window.__game.worldView?.actors?.values?.() || [])].map((x) => x.remote).find((x) => x?.name === 'Annzone');
  return { inView: !!r, zones: (r?.fxGame?.skillState?.clouds || []).map((c) => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2), t: +c.t.toFixed(1), holy: !!c.holy, mesh: !!c.mesh, onScene: !!c.mesh?.parent })) };
});

try {
  const ann = await openHunter('ann', 'Annzone');
  const bea = await openHunter('bea', 'Beazone');
  await place(ann.page, ANN, { x: ANN.x + 5, z: ANN.z });
  await place(bea.page, NEAR, ANN);
  // Out of sight on World 1 too: walked there, under World 1's 16 m/s speed cap.
  await walk(bea.page, NEAR, FAR, 75);
  await bea.page.evaluate(() => {
    const g = window.__game; const v = g.worldView; window.__casts = [];
    const f = v.playRemoteSkill.bind(v);
    v.playRemoteSkill = (msg) => { window.__casts.push(msg.skill); return f(msg); };
  });
  const sb = [...srv.world.players.values()].find((p) => p.name === 'Beazone');
  const sa = [...srv.world.players.values()].find((p) => p.name === 'Annzone');
  check('World 1 has Bea out of Ann\'s sight', sb && sa && Math.hypot(sb.x - sa.x, sb.z - sa.z) > 100, `${Math.round(Math.hypot(sb.x - sa.x, sb.z - sa.z))} m`);
  const skills = Object.values(SKILLS).filter((s) => s.classId === 'paladin' && s.kind !== 'passive').map((s) => s.id);
  await ann.page.evaluate((skills) => {
    const g = window.__game; const pr = g.progress; const d = pr.data;
    d.skills = d.skills || {}; d.skills.classId = 'paladin';
    d.skills.trained = Object.fromEntries(skills.map((id) => [id, true]));
    const real = pr.hasSkill.bind(pr); pr.hasSkill = (id) => skills.includes(id) || real(id);
  }, skills);
  await sleep(2500);
  check('Bea, 140 m away, does not see Ann', !(await seenZones(bea.page)).inView);
  const cast = await ann.page.evaluate(async () => {
    const p = window.__game.player; p.cds = {}; p.mana = 9999; p.fury = 999; p.stamina = 999;
    const { castSkill } = await import('/src/systems/skillcast.js');
    return castSkill(window.__game, 'consecration');
  });
  check('Ann lays down Consecration', cast === true);
  const own = await zonesOn(ann.page);
  console.log('Ann\'s zone', JSON.stringify(own));
  // Bea comes into view while it still burns.
  await sleep(600);
  check('Bea was not told of the cast', (await bea.page.evaluate(() => window.__casts)).length === 0);
  await walk(bea.page, FAR, NEAR, 75);
  const t0 = await gameTime(bea.page);
  while ((await gameTime(bea.page)) - t0 < 0.8) await sleep(150);
  const seen = await seenZones(bea.page);
  const mine = await zonesOn(ann.page);
  console.log('Ann still has', JSON.stringify(mine), ' Bea sees', JSON.stringify(seen));
  check('Bea now sees Ann', seen.inView);
  const z = seen.zones[0];
  check('Bea sees Ann\'s Consecration on the ground', !!z && z.holy && z.mesh && z.onScene, JSON.stringify(seen.zones));
  check('where Ann\'s lies', !!z && Math.hypot(z.x - own[0].x, z.z - own[0].z) < 0.05);
  check('with about the time Ann\'s has left', !!z && mine[0] && Math.abs(z.t - mine[0].t) < 1.2, `${z?.t} vs ${mine[0]?.t}`);
  // A picture from Bea's screen.
  await bea.page.setViewportSize({ width: 800, height: 450 });
  await sleep(2500);
  await bea.page.screenshot({ path: `${OUT}/late-consecration-${TAG}.png` });
  await bea.page.setViewportSize({ width: 400, height: 225 });
  // It runs out with Ann's.
  for (let i = 0; i < 120 && (await zonesOn(ann.page)).length; i++) await sleep(250);
  const t1 = await gameTime(bea.page);
  while ((await gameTime(bea.page)) - t1 < 1.5) await sleep(150);
  const after = await seenZones(bea.page);
  check('and is gone when Ann\'s is', after.zones.length === 0, JSON.stringify(after.zones));
  writeFileSync(`${OUT}/late-zone-${TAG}.json`, JSON.stringify({ own, seen, after }, null, 1));
} finally {
  console.log(failed ? `${failed} FAILED` : 'all passed');
  await browser.close();
  await srv.close?.();
  await vite.close();
  process.exitCode = failed ? 1 : 0;
}
