// Windward Haven's portal and vault on a local World 1 with two hunters. Ann attunes the Oakhollow portal and the
// Windward one, travels between them from the portals' own window, and Bea, standing at the docks, sees her arrive.
// Then the vault: the roof is off inside, F's plate is the crate's, and it opens the storage box.
// Run: node agent-logs/windward-haven/check.mjs   (OUT=dir for the pictures; PORT=vite port;
// PART=vault for the vault alone, with one hunter)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/windward-haven`;
const PORT = Number(process.env.PORT || 4398);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
// No monsters: the check is about the hunters, and an empty world keeps the software-rendered pages quick.
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { steps: [], problems: [] };
const problem = (text) => { report.problems.push(text); console.log('PROBLEM', text); };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(name, JSON.stringify(data)); };

async function openHunter(token, name, classId) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 360 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async ({ name, classId }) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, { name, classId });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = [];
    g.mmo.ws.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (m.type === 'error') window.__errs.push(m.code || m.message || 'error'); } catch { /* not a JSON frame */ } });
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    // The pictures show the hunters, not the chat box or the first-steps tutorial.
    const hide = document.createElement('style');
    hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }';
    document.head.appendChild(hide);
  });
  return { ctx, page, logs, name };
}

/** Stands a hunter somewhere on both sides (World 1 and the page): the check is about the village, not the walk to it. */
async function stand(h, x, z, yaw = 0) {
  const p = [...srv.world.players.values()].find((q) => q.name === h.name);
  await h.page.evaluate(({ x, z, yaw }) => {
    const g = window.__game; const P = g.player;
    P.pos.set(x, g.world.heightAt(x, z), z); P.vel.set(0, 0, 0); P.yaw = yaw; g._streamX = null; g._streamZ = null; g.snapCamera();
  }, { x, z, yaw });
  p.x = x; p.z = z; p.y = await h.page.evaluate(({ x, z }) => window.__game.world.heightAt(x, z), { x, z });
  await sleep(1500);
  await h.page.evaluate(() => { window.__errs.length = 0; });
}
const at = (h) => h.page.evaluate(() => { const g = window.__game; return { x: +g.player.pos.x.toFixed(1), z: +g.player.pos.z.toFixed(1), errs: [...window.__errs] }; });
const onServer = (h) => { const p = [...srv.world.players.values()].find((q) => q.name === h.name); return { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; };
const seen = (h, name) => h.page.evaluate((name) => { const r = [...(window.__game.remotes?.values?.() || [])].find((x) => x.name === name); return r ? { x: +r.x.toFixed(1), z: +r.z.toFixed(1) } : null; }, name);
const near = (a, b, d = 1) => !!a && Math.hypot(a.x - b.x, a.z - b.z) < d;
const until = async (fn, ms = 30000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await sleep(300); } return v; };
const ok = (name, pass, data = {}) => { step(name, { pass: !!pass, ...data }); if (!pass) problem(name); };
const picture = async (h, name, cam) => {
  await h.page.evaluate((cam) => { window.__cam = cam; }, cam);
  await h.page.setViewportSize({ width: 1280, height: 720 });
  await sleep(4000);
  await h.page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82, timeout: 180000 });
  await h.page.setViewportSize({ width: 420, height: 360 });
  await h.page.evaluate(() => { window.__cam = null; });
};
/** Opens the portal the hunter stands at and travels to `name` from its window, as a player does. */
async function travel(h, name) {
  await h.page.evaluate(() => { const g = window.__game; g.attunePortal(g.nearestPortal()); });
  await h.page.click(`.portal-list .tome-go:has(b:text-is("${name}"))`);
  const ask = await h.page.textContent('.portal-confirm .tome-note');
  await h.page.click('.portal-yes');
  return ask;
}

try {
  const travels = process.env.PART !== 'vault';
  const [bea, ann] = await Promise.all([openHunter('bea', 'Beahaven', 'mage'), ...(travels ? [openHunter('ann', 'Annhaven', 'warrior')] : [])]);
  const { arrivalOf, portalById } = await import(`${ROOT}/src/data/portals.js`);
  const windward = arrivalOf(portalById('windward'));
  const oak = arrivalOf(portalById('oakhollow'));
  if (travels) {
  const cleared = await ann.page.evaluate(() => window.__game.world.gateCleared.filter((r) => /windward/.test(r.gate)).map((r) => `${r.gate} ${r.x.toFixed(0)},${r.z.toFixed(0)}`));
  step('props taken out', { cleared });

  await stand(bea, windward.x + 3, windward.z + 2, -Math.PI / 2);
  await stand(ann, windward.x, windward.z, 0);
  ok('Ann stands at the Windward portal', (await ann.page.evaluate(() => window.__game.nearestPortal()?.id)) === 'windward');
  await ann.page.evaluate(() => { const g = window.__game; g.attunePortal(g.nearestPortal()); });
  ok('attuned, and its window opens', await ann.page.evaluate(() => window.__game.progress.knowsPortal('windward') && !!document.querySelector('.portal-list')));
  await ann.page.evaluate(() => window.__game.hud.closePanel());
  await stand(ann, oak.x, oak.z, 0);
  const ask = await travel(ann, 'Windward Haven Portal');
  await sleep(2500);
  const there = await at(ann);
  ok('Ann travels Oakhollow to Windward Haven', near(there, windward) && near(onServer(ann), windward) && !there.errs.length, { ask, there, server: onServer(ann) });
  ok('Bea sees her arrive', await until(async () => near(await seen(bea, 'Annhaven'), windward)), { seen: await seen(bea, 'Annhaven') });
  if (!process.env.NOPICS) await picture(bea, 'portal', { at: [667.5, 6.6, -479.5], to: [659.5, 3.6, -490.5] });
  await travel(ann, 'Oakhollow Portal');
  await sleep(2500);
  const back = await at(ann);
  ok('and back to Oakhollow', near(back, oak) && near(onServer(ann), oak) && !back.errs.length, { back });
  }

  // The vault.
  const V = await bea.page.evaluate(() => { const v = window.__game.world.windwardVault; return { x: v.x, z: v.z, y: v.y, door: v.door, crate: { x: v.crate.x, z: v.crate.z } }; });
  await stand(bea, V.door.x, V.door.z - 1.5, 0);
  ok('the roof is on from outside', await until(() => bea.page.evaluate(() => window.__game.world.windwardVault.roof.visible)));
  if (!process.env.NOPICS && travels) {
    await picture(bea, 'vault', { at: [V.x + 5.5, V.y + 4.6, V.z - 10.5], to: [V.x, V.y + 1.6, V.z] });
    await picture(bea, 'village', { at: [676, 17, -458], to: [657, 2.6, -483] });
  }
  await stand(bea, V.crate.x, V.crate.z - 1.9, 0);
  ok('the roof is off inside', await until(() => bea.page.evaluate(() => !window.__game.world.windwardVault.roof.visible)));
  ok('the crate is in reach', await until(() => bea.page.evaluate(() => window.__game.storageNear && window.__game.activeCrate() === window.__game.world.windwardVault.crate)));
  await bea.page.evaluate(() => { const g = window.__game; g.progress.addGood('shrimp', 3); g.openStorage(); });
  ok('the storage box opens and the lid lifts', await until(() => bea.page.evaluate(() => window.__game.hud.panelId === 'storage' && window.__game.world.windwardVault.crate.lid.rotation.x < -0.6)));
  await bea.page.evaluate(() => window.__game.hud.closePanel());
  const keeper = await bea.page.evaluate(() => { const n = window.__game.ambient.npcs.find((q) => q.def?.id === 'windwardVault'); return n ? { name: n.def.name, title: n.def.title, service: n.def.service, x: +n.x.toFixed(1), z: +n.z.toFixed(1) } : null; });
  ok('the keeper is behind the counter', keeper?.service === 'storage', { keeper });
  if (!process.env.NOPICS) await picture(bea, 'vault-inside', { at: [V.x + 0.4, V.y + 7.2, V.z - 5.6], to: [V.x, V.y + 0.6, V.z + 0.5] });
  const spot = await at(bea);
  ok('World 1 agreed with every step', !spot.errs.length, { errs: spot.errs });
  for (const h of [ann, bea].filter(Boolean)) if (h.logs.length) step(`${h.name} console`, { logs: h.logs.slice(0, 6) });
} catch (err) {
  problem(err.stack || String(err));
} finally {
  await browser.close();
  await srv.close();
  await vite.close();
}
console.log(report.problems.length ? `${report.problems.length} PROBLEM(S)` : 'ALL OK');
process.exit(report.problems.length ? 1 : 0);
