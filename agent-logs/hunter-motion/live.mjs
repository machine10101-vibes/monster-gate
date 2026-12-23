// Two hunters on a local World 1: a paladin with a maul and a rogue with a dagger walk, chain, roll and hop; both screens watch the feet.
// node agent-logs/hunter-motion/live.mjs
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const PORT = 4437;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

let shift = 0;
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, now: () => Date.now() + shift, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function openHunter(token, name, cls) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', token, e.message));
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(([name, cls]) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: cls });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, [name, cls]);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => sessionStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })) || localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  const st = () => page.evaluate(() => ({ status: window.__game?.worldView?.status, held: window.__game?.worldHold?.held, market: window.__game?.mmo?.marketReady, guest: window.__game?.mmo?.you?.guest, started: window.__game?.started }));
  console.log(token, 'after mount', JSON.stringify(await st()));
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 }).catch(async (e) => { console.log(token, 'stuck', JSON.stringify(await st())); throw e; });
  await page.waitForFunction(() => window.__game.mmo?.marketReady, null, { timeout: 30000 }).catch(async () => { console.log(token, 'no market', JSON.stringify(await st())); });
  return { ctx, page };
}


const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const watch = (page, ms) => page.evaluate((ms) => new Promise((done) => {
  const g = window.__game;
  const fresh = () => ({ steps: {}, states: {}, planted: 0, drag: 0, lifts: 0, moved: 0, air: 0, bad: 0, held: null, last: null });
  const out = { own: fresh(), other: fresh(), frames: 0 };
  const see = (b, r) => {
    r.states[b.state] = 1; r.held = b.heldKind;
    if (b.state === 'attack') r.steps[b.combo] = 1;
    if (r.at) r.moved += Math.hypot(b.pos.x - r.at[0], b.pos.z - r.at[1]);
    r.at = [b.pos.x, b.pos.z];
    if (b.pos.y - g.world.heightAt(b.pos.x, b.pos.z) > 0.2) r.air++;
    for (const j of ['legL', 'legR', 'kneeL', 'kneeR', 'hip', 'upper', 'head']) if (!b.model[j].quaternion.toArray().every(Number.isFinite)) r.bad++;
    const s = b.steps;
    const feet = s?.on ? s.feet.map((f) => ({ x: f.x, z: f.z, u: f.u })) : null;
    if (feet && r.last) feet.forEach((f, i) => {
      if (f.u >= 1 && r.last[i].u >= 1) { r.planted++; r.drag = Math.max(r.drag, Math.hypot(f.x - r.last[i].x, f.z - r.last[i].z)); }
      if (f.u < 1 && r.last[i].u >= 1) r.lifts++;
    });
    r.last = feet;
  };
  const t0 = performance.now();
  // Software drawing is a frame a second here: leave the picture out while sampling.
  const draw = g.renderer.render; g.renderer.render = () => {};
  const tick = () => {
    const m = g.remotes;
    const r = m && [...(m.values?.() || Object.values(m))].find((x) => x?.body);
    see(g.player, out.own); if (r) see(r.body, out.other); out.frames++;
    if (performance.now() - t0 < ms) requestAnimationFrame(tick); else { g.renderer.render = draw; for (const k of ['own', 'other']) { delete out[k].last; delete out[k].at; } done(out); }
  };
  tick();
}), ms);
try {
  const [ann, bea] = await Promise.all([openHunter('ann', 'Annmaul', 'paladin'), openHunter('bea', 'Beaknife', 'rogue')]);
  const setup = (h, held, dx) => h.page.evaluate(({ held, dx }) => {
    const g = window.__game; const p = g.player;
    p.god = true; p.pos.x += dx; p.pos.y = g.world.heightAt(p.pos.x, p.pos.z);
    p.setSheath(held); p.setHeld(held); g.mmo.view?.emitMove?.();
  }, { held, dx });
  await setup(ann, 'ironhammer', 0); await setup(bea, 'irondagger', 3);
  await wait(3000);
  const act = (h, style, held) => h.page.evaluate(({ style, held }) => {
    const g = window.__game; const p = g.player; const input = g.input;
    let n = 0; const dirs = [[0, 0], [0, 0], [0, 1], [0, 0], [1, 0], [0, 0]];
    const way = () => dirs[n % 6];
    g.input = Object.create(input, { moveX: { get: () => way()[0], set() {} }, moveY: { get: () => way()[1], set() {} }, aim: { get: () => ({ has: false }), set() {} }, touch: { get: () => false, set() {} }, attackHeld: { get: () => false, set() {} }, shieldHeld: { get: () => false, set() {} } });
    const it = { id: held, held, kind: 'melee', style, dur: 0.6, stam: 0, dmg: 1 };
    const beat = setInterval(() => { n++; p.stamina = 999; if (n % 6 === 4) p.tryRoll(p.facing.clone()); else if (n % 12 === 2) { if (p.vy === 0 || p.onGround) p.vy = 6; } else if (p.state === 'idle') p.beginAttack(it, n % 3, true); }, 800);
    setTimeout(() => { clearInterval(beat); g.input = input; }, 17000);
  }, { style, held });
  await act(ann, 'twohand', 'ironhammer'); await act(bea, 'dagger', 'irondagger');
  await wait(600);
  const [a, b] = await Promise.all([watch(ann.page, 15000), watch(bea.page, 15000)]);
  console.log(JSON.stringify({ a, b }));
  for (const [who, own, seen] of [['the paladin', a.own, b.other], ['the rogue', b.own, a.other]]) {
    const both = [own, seen];
    check(`${who}: moves, swings and rolls on both screens`, both.every((r) => r.moved > 2 && r.states.attack && r.states.roll), both.map((r) => `${r.moved.toFixed(1)} m ${Object.keys(r.states)}`).join(' / '));
    check(`${who}: all three chain steps on both screens`, both.every((r) => Object.keys(r.steps).length === 3));
    check(`${who}: feet planted, stepping and never dragged on both screens`, both.every((r) => r.planted > 10 && r.lifts > 2 && r.drag < 0.12), both.map((r) => `${r.planted} planted, ${r.lifts} steps, worst ${(r.drag * 100).toFixed(1)} cm`).join(' / '));
    check(`${who}: every joint stays sound`, both.every((r) => r.bad === 0));
  }
} catch (e) {
  failed += 1;
  console.log('ERROR', e.message);
} finally {
  await browser.close();
  await srv.close();
  await vite.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
}
