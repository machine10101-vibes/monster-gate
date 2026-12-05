/** Two real browser clients on a local World 1, both by the lake: is the same fish in the air at the same world moment? */
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate/.claude/worktrees/agent-a9b2b20597426d461';
const OUT = process.argv[2] || '/tmp/claude-0/s/183195263864/scratchpad/builderF';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import('/home/user/monster-gate/node_modules/vite/dist/node/index.js');
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const PORT = Number(process.env.PROBE_PORT || 4467);
const srv = await startWorld({ tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { host: '127.0.0.1', port: PORT, strictPort: true } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mk = async (tok) => {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(tok, 'PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log(tok, m.type(), m.text().slice(0, 200)); });
  await page.addInitScript((tok) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: tok }));
  }, tok);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (tok) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: tok === 'ann' ? 'Ann' : 'Bea', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = tok === 'ann' ? 'Ann' : 'Bea'; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, tok);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 180000 });
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', location.pathname + location.search + '&mmo=1'); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.mmo?.you?.id, null, { timeout: 60000 }).catch(() => console.log(tok, 'no self id'));
  return page;
};
// Stand by the lake, the camera on the same fishing spot on both screens.
const SPOT = Number(process.argv[3] || 2);
const lakeView = (page, dx) => page.evaluate(async ([SPOT, dx]) => {
  const g = window.__game, p = g.player;
  const s = g.world.fishSpots[SPOT];
  const x = s.x + dx, z = s.z - 5;
  p.pos.set(x, g.world.heightAt(x, z), z);
  // Keep the hunter by the lake even if World 1 puts them back (a debug jump, not a walk).
  setInterval(() => p.pos.set(x, g.world.heightAt(x, z), z), 20);
  const orig = g.positionCamera.bind(g);
  g.positionCamera = (dt) => { orig(dt); g.camera.position.set(s.x + 2.2, s.y + 2.0, s.z - 4.2); g.camera.lookAt(s.x, s.y + 0.4, s.z); g.camera.updateMatrixWorld(); };
  return { spot: [s.x, s.z], id: s.serverId, catches: s.catches };
}, [SPOT, dx]);
/** Freeze this screen's clock at World 1 time Tw (seconds), as this screen reckons World 1 time. */
const freezeAt = (page, Tw) => page.evaluate(async (Tw) => {
  const { worldMs, worldSeconds } = await import('/src/world/worldClock.js');
  // Held at Tw even when a pong re-syncs the clock's offset.
  let now = Date.now();
  const hold = () => { now += Tw * 1000 - worldMs(now); };
  hold();
  Date.now = () => now;
  setInterval(hold, 20);
  return worldSeconds();
}, Tw);
const fishState = (page) => page.evaluate(([SPOT]) => {
  const s = window.__game.world.fishSpots[SPOT];
  const m = s.jump?.model;
  const w = window.__game.world;
  window.__shim = { uTime: w.fishMats?.rod?.uniforms?.uTime?.value, sea: Object.entries(w.fishMats || {}).map(([k, m]) => [k, m.uniforms.uTime.value]) };
  return m?.visible ? { shim: window.__shim, k: s.jump.k, pos: [m.position.x, m.position.y, m.position.z].map((v) => +v.toFixed(3)), yaw: +m.rotation.y.toFixed(3), roll: +m.rotation.z.toFixed(3) } : null;
}, [SPOT]);
try {
  const a = await mk('ann');
  const b = await mk('bea');
  console.log('A', JSON.stringify(await lakeView(a, -1.5)));
  console.log('B', JSON.stringify(await lakeView(b, 1.5)));
  // The next moment this spot's fish is halfway through a leap, by World 1's clock.
  const Tw = await a.evaluate(async ([SPOT]) => {
    const { fishJumpAt } = await import('/src/world/gatherSite.js');
    const { worldSeconds } = await import('/src/world/worldClock.js');
    const s = window.__game.world.fishSpots[SPOT];
    const t0 = worldSeconds();
    for (let T = t0 + 5; T < t0 + 60; T += 0.005) { const l = fishJumpAt(s, T); if (l && Math.abs(l.u - 0.5) < 0.006) return T; }
    return null;
  }, [SPOT]);
  console.log('mid-leap at world second', Tw);
  const ta = await freezeAt(a, Tw);
  const tb = await freezeAt(b, Tw);
  console.log('frozen at', ta, tb);
  await a.waitForTimeout(3000);
  for (let i = 0; i < 30; i++) {
    const fa = await fishState(a);
    const fb = await fishState(b);
    console.log('FISH A', JSON.stringify(fa), 'B', JSON.stringify(fb));
    if (fa && fb) break;
    await a.waitForTimeout(1000);
  }
  await a.locator('canvas').first().screenshot({ path: `${OUT}/fish-leap-ann.png` });
  await b.locator('canvas').first().screenshot({ path: `${OUT}/fish-leap-bea.png` });
  console.log('shots saved');
} finally { await browser.close(); await vite.close(); await srv.close(); }
