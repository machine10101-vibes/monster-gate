/** Two real browser clients on a local World 1 watching one Bellwarden: its spray skill and its death, side by side. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const ROOT = '/home/user/monster-gate/.claude/worktrees/agent-a55a7565836453571';
const OUT = `${ROOT}/agent-logs/monster-dice-shots`;
const LOG = process.env.PROBE_LOG || '/tmp/probe-monster.json';
fs.mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import('/home/user/monster-gate/node_modules/vite/dist/node/index.js');
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const srv = await startWorld({ tickMs: 50, allowedOrigins: ['http://127.0.0.1:4193'] });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { host: '127.0.0.1', port: 4193, strictPort: true } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mk = async (tok) => {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(tok, 'PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(tok, m.type(), m.text().slice(0, 200)); });
  await page.addInitScript((tok) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: tok }));
  }, tok);
  await page.goto(`http://127.0.0.1:4193/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (tok) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: tok === 'ann' ? 'Ann' : 'Bea', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = tok === 'ann' ? 'Ann' : 'Bea'; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, tok);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', location.pathname + location.search + '&mmo=1'); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.mmo?.you?.id, null, { timeout: 60000 }).catch(() => console.log(tok, 'no self id'));
  await page.evaluate(() => setInterval(() => { const p = window.__game.player; if (p && !p.dead) { p.hp = p.maxHp; } }, 50));
  return page;
};
const place = (page, x, z, yaw) => page.evaluate(([x, z, yaw]) => { const g = window.__game, p = g.player; p.pos.set(x, g.world.heightAt(x, z), z); p.yaw = yaw; p.facing = yaw; }, [x, z, yaw]);
// The same camera on both screens, looking at the boss from the side; every emit and vfx call is logged.
const rig = (page, id, at) => page.evaluate(([id, at]) => {
  const g = window.__game;
  const orig = g.positionCamera.bind(g);
  g.positionCamera = (dt) => { orig(dt); const y = g.world.heightAt(at.x, at.z); g.camera.position.set(at.x + 2, y + 7, at.z - 17); g.camera.lookAt(at.x + 6, y + 3, at.z); g.camera.updateMatrixWorld(); };
  window.__emits = [];
  // Only the world: no panels, names or bars over it.
  document.body.style.visibility = 'hidden';
  g.renderer.domElement.style.visibility = 'visible';
  const fx = g.fx;
  const emit = fx.emit.bind(fx);
  fx.emit = (...a) => { if (window.__rec) window.__emits.push(a.slice(3, 9).map((v) => (typeof v === 'number' ? +v.toFixed(3) : v))); return emit(...a); };
  // Freeze: stop the particles and the boss where they are, so the two screens can be shot at one moment.
  const upd = fx.update.bind(fx);
  fx.update = (dt, ...r) => upd(window.__freeze ? 0 : dt, ...r);
  window.__boss = () => (window.__bossRef ||= g.monsters.find((m) => m.serverId === id));
  const tick = setInterval(() => {
    const m = window.__boss();
    if (!m || m.__wrapped) return;
    m.__wrapped = true;
    const u = m.update.bind(m);
    m.update = (dt) => { if (!window.__freeze) u(dt); };
  }, 50);
  void tick;
}, [id, at]);

try {
  const a = await mk('ann');
  const b = await mk('bea');
  const p0 = await a.evaluate(() => [window.__game.player.pos.x, window.__game.player.pos.z]);
  const at = { x: p0[0], z: p0[1] + 50 };
  await place(a, at.x - 4, at.z - 12, 0);
  await place(b, at.x + 4, at.z - 12, 0);
  const W = srv.world;
  const bw = W.monsters.find((m) => m.type === 'bellwarden');
  const zone = [...W.players.values()][0]?.zone;
  Object.assign(bw, { x: at.x, z: at.z, homeX: at.x, homeZ: at.z, zone, state: 'idle', yaw: Math.PI / 2 });
  W.tickBellwarden = function () {};
  W.dirtyMonsters.add(bw.id);
  for (const p of [a, b]) await rig(p, bw.id, at);
  for (const p of [a, b]) await p.waitForFunction(() => window.__boss?.()?.obj?.visible, null, { timeout: 120000 });
  console.log('both screens see the Bellwarden', bw.id);
  await a.waitForTimeout(2500);
  const shots = [];
  const shoot = async (name, go, until) => {
    for (const p of [a, b]) await p.evaluate(() => { window.__emits = []; window.__rec = true; window.__freeze = false; });
    await go();
    await Promise.all([a, b].map((p) => p.waitForFunction(until, null, { timeout: 60000 }).then(() => p.evaluate(() => { window.__freeze = true; window.__rec = false; }))));
    const info = await Promise.all([a, b].map((p) => p.evaluate(() => { const m = window.__boss(); return { st: m.state, t: +m.t.toFixed(2), n: m.stateN, dead: m.dead, emits: window.__emits }; })));
    await a.waitForTimeout(400);
    await a.locator('canvas').first().screenshot({ path: `${OUT}/${name}-ann.png` });
    await b.locator('canvas').first().screenshot({ path: `${OUT}/${name}-bea.png` });
    shots.push({ name, info });
    fs.writeFileSync(LOG, JSON.stringify(shots));
    const key = (e) => JSON.stringify(e.slice(0, 6));
    const sa = new Set(info[0].emits.map(key));
    const sb = new Set(info[1].emits.map(key));
    const both = [...sa].filter((k) => sb.has(k)).length;
    console.log(name, 'ann', info[0].st, info[0].t, 'sq', info[0].n, 'emits', sa.size, '| bea', info[1].st, info[1].t, 'sq', info[1].n, 'emits', sb.size, '| shared', both);
  };
  await shoot('bellwarden-spray', async () => {
    bw.state = 'spraywind';
    W.dirtyMonsters.add(bw.id);
    await a.waitForTimeout(1300);
    bw.state = 'spray';
    W.dirtyMonsters.add(bw.id);
  }, () => window.__boss()?.state === 'spray' && window.__boss().t > 0.15);
  for (const p of [a, b]) await p.evaluate(() => { window.__freeze = false; });
  await a.waitForTimeout(1500);
  await shoot('bellwarden-death', async () => {
    bw.hp = 0;
    W.dirtyMonsters.add(bw.id);
    for (let i = 0; i < 2; i++) {
      await a.waitForTimeout(1000);
      console.log('death?', JSON.stringify(await Promise.all([a, b].map((p) => p.evaluate(() => { const m = window.__boss(); const e = window.__game.mmo.entities.monsters.find((x) => x.id === m.serverId); return { dead: m.dead, deadT: m.deadT, hp: m.hp, inList: window.__game.monsters.includes(m), entry: e ? { hp: e.hp, alive: e.alive, sq: e.sq } : null }; })))));
    }
  }, () => window.__boss()?.dead && window.__boss().deadT > 0.3);
  fs.writeFileSync(LOG, JSON.stringify(shots));
} finally { await browser.close(); await vite.close(); await srv.close(); }
