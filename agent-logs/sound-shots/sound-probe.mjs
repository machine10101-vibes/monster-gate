/** Two real browser clients on a local World 1: what does Bea's screen hear when Ann swings and chops? */
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate/.claude/worktrees/agent-ac0dee5f872db8228';
const OUT = `${ROOT}/agent-logs/sound-shots`;
const PORT = 4197;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const fs = await import('node:fs');
fs.mkdirSync(OUT, { recursive: true });
const srv = await startWorld({ tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { host: '127.0.0.1', port: PORT, strictPort: true } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const DIST = Number(process.argv[2] || 5);
const mk = async (tok) => {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(tok, 'PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(tok, m.type(), m.text().slice(0, 200)); });
  await page.addInitScript((tok) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: tok }));
  }, tok);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (tok) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: tok === 'ann' ? 'Ann' : 'Bea', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = tok === 'ann' ? 'Ann' : 'Bea'; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, tok);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', location.pathname + location.search + '&mmo=1'); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.mmo?.you?.id, null, { timeout: 60000 }).catch(() => console.log(tok, 'no self id'));
  // Write down every note this screen's Audio8 plays (the hunter's own and every voice's, which play through it).
  await page.evaluate(() => {
    const au = window.__game.audio;
    window.__notes = [];
    for (const k of ['tone', 'noise']) {
      const orig = au[k].bind(au);
      au[k] = (...x) => { window.__notes.push([k, ...x.map((v) => (typeof v === 'number' ? +v.toFixed(4) : v))]); return orig(...x); };
    }
  });
  return page;
};
const notes = (page) => page.evaluate(() => window.__notes.splice(0));
const heard = (page) => page.evaluate(() => {
  const r = [...window.__game.worldView.actors.values()][0]?.remote;
  return r?.voice ? Object.keys(r.voice.heard).filter((k) => k !== 'throttle').sort() : null;
});
const pace = (page, ms) => page.waitForTimeout(ms);

try {
  const a = await mk('ann');
  const b = await mk('bea');
  // Ann next to a choppable tree, with a sword; Bea DIST units off, both standing still.
  const spot = await a.evaluate(async () => {
    const g = window.__game, pr = g.progress;
    pr.data.crafted.velthsword = true; pr.data.weapon = 'velthsword'; g.applyGear(); g.selectSlot(g.sel, true);
    const P = g.player.pos;
    const n = [...g.world.treeNodes].filter((t) => t.ready && t.standX != null).sort((u, v) => Math.hypot(u.x - P.x, u.z - P.z) - Math.hypot(v.x - P.x, v.z - P.z))[0];
    g.player.pos.set(n.standX, g.world.heightAt(n.standX, n.standZ), n.standZ);
    g.player.yaw = Math.atan2(n.x - n.standX, n.z - n.standZ);
    g.snapCamera();
    setInterval(() => { const p = g.player; if (p && !p.dead) { p.hp = p.maxHp; p.stamina = p.maxStamina; } }, 50);
    return { x: n.standX, z: n.standZ, tree: n.type, tx: n.x, tz: n.z };
  });
  console.log('ANN at tree', JSON.stringify(spot));
  await b.evaluate(([x, z]) => { const g = window.__game; g.player.pos.set(x, g.world.heightAt(x, z), z); g.snapCamera(); }, [spot.x + DIST, spot.z]);
  await b.waitForFunction(([x, z]) => { const r = [...window.__game.worldView.actors.values()][0]?.remote; return r && r.ready && Math.hypot(r.x - x, r.z - z) < 0.5; }, [spot.x, spot.z], { timeout: 240000 });
  const frame = (page) => page.evaluate(([x, z]) => { const g = window.__game; const orig = g.positionCamera.bind(g); g.positionCamera = (dt) => { orig(dt); const y = g.world.heightAt(x, z); g.camera.position.set(x + 4, y + 3, z + 6); g.camera.lookAt(x, y + 1.2, z); g.camera.updateMatrixWorld(); }; }, [spot.x, spot.z]);
  await frame(a); await frame(b);
  await pace(a, 1500);
  const dist = await b.evaluate(() => { const g = window.__game, r = [...g.worldView.actors.values()][0].remote; return +Math.hypot(r.x - g.player.pos.x, r.z - g.player.pos.z).toFixed(2); });
  console.log('Bea hears Ann from', dist);
  await notes(a); await notes(b);

  // 1. One swing.
  await a.evaluate(() => { const g = window.__game, p = g.player; p.tryAttack(g.items[g.sel]); });
  await pace(a, 1800);
  const swingA = await notes(a);
  const swingB = await notes(b);
  console.log('SWING ann own notes', swingA.length, JSON.stringify(swingA));
  console.log('SWING bea hears', swingB.length, JSON.stringify(swingB));
  console.log('SWING bea voice heard', JSON.stringify(await heard(b)));
  await Promise.all([a.locator('canvas').first().screenshot({ path: `${OUT}/swing-own.png` }), b.locator('canvas').first().screenshot({ path: `${OUT}/swing-other.png` })]);

  // 2. Chopping the tree for a few strokes (the real gather session).
  const began = await a.evaluate(() => { const g = window.__game; g.player.setState('idle'); const t = g.gather.findTarget(); return t?.kind === 'chop' ? g.gather.begin(t) : `no tree target (${t?.kind})`; });
  console.log('CHOP began', began);
  await pace(a, 200);
  await notes(a); await notes(b);
  // Software rendering runs the game clock slowly: bring each stroke up to just before the axe lands (the real
  // Gathering.runChop then crosses STRIKE_AT itself and calls chopStrike), three strokes.
  const { STRIKE_AT } = await a.evaluate(async () => ({ STRIKE_AT: (await import('/src/systems/gatherFx.js')).STRIKE_AT }));
  for (let k = 0; k < 3; k++) {
    await a.evaluate((at) => { const s = window.__game.gather.session; if (s) { s.u = at - 0.03; s.prevU = s.u; } }, STRIKE_AT);
    await pace(a, 2500);
    console.log('CHOP state', JSON.stringify(await a.evaluate(() => { const g = window.__game, p = g.player, s = g.gather.session; return { sess: !!s, u: +(s?.u || 0).toFixed(2), st: p.state, hk: p.heldKind }; })));
  }
  const chopA = await notes(a);
  const chopB = await notes(b);
  const isChop = (n) => n[0] === 'tone' && n[1] === 210 && n[3] === 'triangle';
  console.log('CHOP ann own notes', chopA.length, 'chop strokes', chopA.filter(isChop).length, JSON.stringify(chopA.slice(0, 6)));
  console.log('CHOP bea hears', chopB.length, 'chop strokes', chopB.filter(isChop).length, JSON.stringify(chopB.slice(0, 6)));
  console.log('CHOP bea voice heard', JSON.stringify(await heard(b)));
  await Promise.all([a.locator('canvas').first().screenshot({ path: `${OUT}/chop-own.png` }), b.locator('canvas').first().screenshot({ path: `${OUT}/chop-other.png` })]);
  await a.evaluate(() => window.__game.gather.cancel());

  // 3. Bea walks out of earshot (40 units) and Ann swings again: nothing.
  await b.evaluate(([x, z]) => { const g = window.__game; g.player.pos.set(x, g.world.heightAt(x, z), z); }, [spot.x + 40, spot.z]);
  await pace(a, 800);
  await notes(a); await notes(b);
  await a.evaluate(() => { const g = window.__game, p = g.player; p.setState('idle'); p.tryAttack(g.items[g.sel]); });
  await pace(a, 1800);
  const farA = await notes(a);
  const farB = await notes(b);
  console.log('FAR ann own notes', farA.length, '| bea at 40 hears', farB.length, JSON.stringify(farB));
} finally { await browser.close(); await vite.close(); await srv.close(); }
