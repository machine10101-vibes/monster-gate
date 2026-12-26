// Two hunters on a local World 1, to check that each screen shows the other with the new body and the new movement:
// standing (the head glances and nods, the chest breathes), then one runs while the other watches.
// Run: ROOT=/home/user/monster-gate OUT=dir node agent-logs/hunter-body/world1.mjs
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT;
const OUT = process.env.OUT;
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.PORT || 4393);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ pvpLevelOf: undefined, monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (name, data = {}) => console.log(name, JSON.stringify(data));
const t0 = Date.now();
const problems = [];
const problem = (t) => { problems.push(t); console.log('PROBLEM', t); };

async function openHunter(token, name) {
  const ctx = await browser.newContext({ viewport: { width: 1120, height: 630 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'medium'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  say('loaded', { name, s: (Date.now() - t0) / 1000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (name) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  say('started', { name, s: (Date.now() - t0) / 1000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 240000 }).catch(async (e) => { console.log('NOT ONLINE', name, JSON.stringify(logs.slice(0, 6)), await page.evaluate(() => JSON.stringify({ status: window.__game?.worldView?.status, held: window.__game?.worldHold?.held, why: window.__game?.worldHold?.reason }))); throw e; });
  await page.evaluate(() => {
    const g = window.__game;
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    // What a hunter's body is doing, for the local player or a remote one.
    window.__body = (who) => {
      const b = who === 'me' ? g.player : [...g.worldView.actors.values()].map((r) => r.remote).find((r) => r && r.body)?.body;
      if (!b) return null;
      const m = b.model;
      let tris = 0;
      m.root.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      const e = m.head.rotation;
      return { tris: Math.round(tris), headScale: +m.head.children[0]?.scale?.x?.toFixed?.(2) || +m.head.scale.x.toFixed(2), headY: +m.head.position.y.toFixed(3), yaw: e.y, pitch: e.x, roll: e.z,
        armR: m.armR.rotation.x, armL: m.armL.rotation.x, move: b.moveAmt, held: b.heldKind || null, shoulder: m.armL.position.y };
    };
  });
  return { ctx, page, logs, name };
}
const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
const shot = async (h, file, cam, w = 1680, hgt = 945) => {
  const url = await h.page.evaluate(({ cam, w, hgt }) => {
    const g = window.__game; const r = g.renderer;
    window.__cam = cam;
    const was = [r.domElement.width, r.domElement.height, r.getPixelRatio()];
    r.setPixelRatio(1); r.setSize(w, hgt, false);
    const aspect = g.camera.aspect; const fov = g.camera.fov;
    g.camera.aspect = w / hgt; g.camera.fov = cam.fov || fov; g.camera.updateProjectionMatrix();
    r.setRenderTarget(null);
    r.render(g.scene, g.camera);
    const out = r.domElement.toDataURL('image/jpeg', 0.9);
    r.setPixelRatio(was[2]); r.setSize(was[0] / was[2], was[1] / was[2], false);
    g.camera.aspect = aspect; g.camera.fov = fov; g.camera.updateProjectionMatrix();
    window.__cam = null;
    return out;
  }, { cam, w, hgt });
  writeFileSync(`${OUT}/${file}`, Buffer.from(url.split(',')[1], 'base64'));
};
async function place(h, x, z, yaw) {
  const ses = session(h.name);
  const y = await h.page.evaluate(({ x, z, yaw }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    if (yaw !== undefined) p.yaw = yaw;
    return p.pos.y;
  }, { x, z, yaw });
  if (ses) { ses.x = x; ses.z = z; ses.y = y; }
  await h.page.evaluate(() => window.__game.mmo.view?.emitMove?.());
  return y;
}
const span = (a) => +(Math.max(...a) - Math.min(...a)).toFixed(3);
const [ann, bea] = await Promise.all([openHunter('ann', 'Annbody'), openHunter('bea', 'Beabody')]);
say('online', { s: (Date.now() - t0) / 1000 });
try {
  const X = 446; const Z = 148;
  const y = await place(ann, X - 1.1, Z, 0);
  await place(bea, X + 1.1, Z, 0);
  await sleep(2500);
  /* ---- standing: the same body on both screens ---- */
  const stand = {};
  for (const h of [ann, bea]) stand[h.name] = { me: await h.page.evaluate(() => window.__body('me')), other: await h.page.evaluate(() => window.__body('other')) };
  say('standing', stand);
  for (const h of [ann, bea]) {
    const s = stand[h.name];
    if (!s.other) { problem(`${h.name} does not see the other hunter`); continue; }
    for (const [k, b] of Object.entries(s)) if (![b.yaw, b.pitch, b.roll, b.armR, b.armL].every(Number.isFinite)) problem(`${h.name} ${k}: a joint is not a number`);
    if (Math.abs(s.me.headY - s.other.headY) > 1e-6) problem(`${h.name}: own head at ${s.me.headY}, the other's at ${s.other.headY}`);
  }
  if (stand.Annbody.other && Math.abs(stand.Annbody.me.tris - stand.Beabody.other.tris) > 0) problem(`Ann is ${stand.Annbody.me.tris} triangles on her screen and ${stand.Beabody.other.tris} on Bea's`);
  const cam = { at: [X, y + 1.5, Z + 4.2], to: [X, y + 1.05, Z], fov: 34 };
  await shot(ann, 'two-stand-ann.jpg', cam);
  await shot(bea, 'two-stand-bea.jpg', cam);
  await shot(ann, 'two-faces-ann.jpg', { at: [X, y + 1.62, Z + 1.9], to: [X, y + 1.52, Z], fov: 30 });
  /* ---- standing for eight seconds: Bea watches Ann, Ann watches herself ---- */
  const idle = { own: [], seen: [] };
  for (let k = 0; k < 40; k++) {
    idle.own.push(await ann.page.evaluate(() => window.__body('me')));
    idle.seen.push(await bea.page.evaluate(() => window.__body('other')));
    await sleep(200);
  }
  const life = (rows) => ({ yaw: span(rows.map((r) => r.yaw)), pitch: span(rows.map((r) => r.pitch)), roll: span(rows.map((r) => r.roll)), shoulder: span(rows.map((r) => r.shoulder)) });
  say('idle', { own: life(idle.own), seen: life(idle.seen) });
  for (const [k, rows] of Object.entries(idle)) {
    const l = life(rows);
    if (!(l.yaw > 0.02 || l.pitch > 0.02)) problem(`standing, Ann's head does not move on ${k === 'own' ? 'her own' : "Bea's"} screen`);
    if (!(l.shoulder > 0.003)) problem(`standing, Ann does not breathe on ${k === 'own' ? 'her own' : "Bea's"} screen (${l.shoulder})`);
  }
  /* ---- Ann runs; both screens watch her ---- */
  await ann.page.bringToFront();
  await ann.page.keyboard.down('KeyW');
  const run = { own: [], seen: [] };
  for (let k = 0; k < 14; k++) {
    await sleep(150);
    run.own.push(await ann.page.evaluate(() => window.__body('me')));
    run.seen.push(await bea.page.evaluate(() => window.__body('other')));
    if (k === 8) {
      const at = await ann.page.evaluate(() => { const p = window.__game.player; return [p.pos.x, p.pos.y, p.pos.z, p.yaw]; });
      const c = { at: [at[0] + Math.cos(at[3]) * 3.4, at[1] + 1.3, at[2] - Math.sin(at[3]) * 3.4], to: [at[0], at[1] + 1.0, at[2]], fov: 34 };
      await shot(ann, 'two-run-ann.jpg', c);
      await shot(bea, 'two-run-bea.jpg', c);
    }
  }
  await ann.page.keyboard.up('KeyW');
  const moving = (rows) => rows.filter((r) => r.move > 0.5);
  const arms = (rows) => ({ frames: rows.length, back: +Math.max(...rows.map((r) => Math.max(r.armR, r.armL))).toFixed(2), yaw: span(rows.map((r) => r.yaw)), roll: span(rows.map((r) => r.roll)) });
  const own = arms(moving(run.own)); const seen = arms(moving(run.seen));
  say('run', { own, seen });
  if (own.frames < 4) problem('Ann did not run on her own screen');
  if (seen.frames < 4) problem('Bea did not see Ann run');
  for (const [k, a] of [['own', own], ['seen', seen]]) if (a.frames >= 4 && !(a.back < 1.25)) problem(`running, an upper arm goes ${a.back} rad back on the ${k} screen`);
  await sleep(1500);
  for (const h of [ann, bea]) if (h.logs.length) problem(`${h.name} page errors: ${h.logs.slice(0, 3).join(' | ')}`);
} catch (e) {
  problem(`the check itself failed: ${e.message}`);
}
say('done', { problems: problems.length, s: (Date.now() - t0) / 1000 });
await browser.close();
await vite.close();
await srv.close?.();
process.exit(problems.length ? 1 : 0);
