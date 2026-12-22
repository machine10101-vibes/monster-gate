// Two hunters on a local World 1: a ranger and a mage each strafe, back off, shoot and cast while the other watches.
// node agent-logs/mage-rogue-anim/two-hunters.mjs   (OUT=dir for the pictures)
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp';
const PORT = 4431;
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
// What a screen shows of a hunter: their own figure, or the other's.
const watch = (page, ms) => page.evaluate((ms) => new Promise((done) => {
  const g = window.__game;
  const out = { own: null, other: null, frames: 0 };
  const see = (b, r) => { r.turnMin = Math.min(r.turnMin, b.way.turn); r.turnMax = Math.max(r.turnMax, b.way.turn); r.back ||= b.way.back; r.legZ = Math.max(r.legZ, Math.abs(b.model.legL.rotation.z)); r.bend = Math.max(r.bend, b.bowBend || 0); if (b.state === 'attack') r.steps[b.combo] = 1; if (b.castT > 0) r.casts[b.castAnim] = 1; r.held = b.heldKind; };
  const fresh = () => ({ turnMin: 9, turnMax: -9, back: false, legZ: 0, bend: 0, steps: {}, casts: {}, held: null });
  out.own = fresh(); out.other = fresh();
  const t0 = performance.now();
  // Software drawing is a frame a second here: leave the picture out while sampling.
  const draw = g.renderer.render; g.renderer.render = () => {};
  const tick = () => {
    const m = g.remotes;
    const r = m && [...(m.values?.() || Object.values(m))].find((x) => x?.body);
    see(g.player, out.own); if (r) see(r.body, out.other); out.frames++;
    if (performance.now() - t0 < ms) requestAnimationFrame(tick); else { g.renderer.render = draw; done(out); }
  };
  tick();
}), ms);
try {
  const [ann, bea] = await Promise.all([openHunter('ann', 'Annarrow', 'ranger'), openHunter('bea', 'Beaspell', 'mage')]);
  const setup = (h, held, dx) => h.page.evaluate(({ held, dx }) => {
    const g = window.__game; const p = g.player;
    p.god = true; p.pos.x += dx; p.pos.y = g.world.heightAt(p.pos.x, p.pos.z);
    p.setSheath(held); p.setHeld(held); g.mmo.view?.emitMove?.();
  }, { held, dx });
  await setup(ann, 'bow', 0); await setup(bea, 'wand', 3);
  await wait(3500);
  const act = (h, skill, style, held) => h.page.evaluate(({ skill, style, held }) => {
    const g = window.__game; const p = g.player; const input = g.input;
    let n = 0; const dirs = [[1, 0], [0, 1], [-1, 0]];
    g.input = Object.create(input, { moveX: { get: () => dirs[Math.floor(n / 3) % 3][0], set() {} }, moveY: { get: () => dirs[Math.floor(n / 3) % 3][1], set() {} }, aim: { get: () => ({ has: true }), set() {} }, touch: { get: () => false, set() {} }, attackHeld: { get: () => false, set() {} }, shieldHeld: { get: () => false, set() {} } });
    p.aimDir = p.facing.clone();
    const it = { id: held, held, kind: 'ranged', style, dur: 0.6, stam: 0, dmg: 1 };
    const beat = setInterval(() => { n++; p.stamina = 999; if (n % 4 === 0) { p.castSkillId = skill; p.playCast(skill, 0.34); g.mmo?.sendSkillFx?.(skill); g.mmo?.sendSkill?.(skill); } else if (p.state === 'idle') p.beginAttack(it, n % 3, true); }, 900);
    setTimeout(() => { clearInterval(beat); g.input = input; }, 19000);
  }, { skill, style, held });
  await act(ann, 'aimedshot', 'longbow', 'bow'); await act(bea, 'fireball', 'wand', 'wand');
  await wait(800);
  const [a, b] = await Promise.all([watch(ann.page, 16000), watch(bea.page, 16000)]);
  await Promise.all([ann.page.screenshot({ path: `${OUT}/ann.png` }), bea.page.screenshot({ path: `${OUT}/bea.png` })]);
  console.log(JSON.stringify({ a, b }));
  for (const [who, own, seen] of [['the ranger', a.own, b.other], ['the mage', b.own, a.other]]) {
    check(`${who}: hips turn both ways on both screens`, [own, seen].every((r) => r.turnMax > 0.4 && r.turnMin < -0.4), `${own.turnMin.toFixed(2)}..${own.turnMax.toFixed(2)} / ${seen.turnMin.toFixed(2)}..${seen.turnMax.toFixed(2)}`);
    check(`${who}: sidesteps and backs off on both screens`, [own, seen].every((r) => r.legZ > 0.2 && r.back), `${own.legZ.toFixed(2)} / ${seen.legZ.toFixed(2)}`);
    check(`${who}: all three chain steps seen by the other`, Object.keys(own.steps).length === 3 && Object.keys(seen.steps).length === 3, `${Object.keys(own.steps)} / ${Object.keys(seen.steps)}`);
  }
  check('the bow bends on both screens', a.own.bend > 0.8 && b.other.bend > 0.8, `${a.own.bend.toFixed(2)} / ${b.other.bend.toFixed(2)}`);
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
