// Every class casts every skill in the running game (its own effects, physics and landing) on a local World 1.
// node agent-logs/hunter-motion/live-casts.mjs [class,class]  (two at a time; the test world knows two accounts)
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const PORT = 4400 + Math.floor(Math.random() * 300);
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
  page.on('pageerror', (e) => { failed += 1; console.log('PAGEERROR', token, e.message); });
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


const HANDS = { warrior: ['ironsword', 'yetikingaxe'], paladin: ['irononehammer', 'ironhammer'], ranger: ['darkbow', 'darkcrossbow'], mage: ['darkwand', 'darkstaff'], rogue: ['irondagger'] };
/** Skills that are refused with no foe near. */
const NEEDS_PREY = ['markedprey', 'venomburst', 'shadowstep', 'deathmark', 'chainlightning', 'stormcall', 'tempest'];
const run = (page, cls, held) => page.evaluate(async ({ cls, held }) => {
  const g = window.__game; const p = g.player;
  const { SKILLS } = await import('/src/data/skills.js');
  const { castSkill } = await import('/src/systems/skillcast.js');
  g.progress.hasSkill = (id) => SKILLS[id]?.kind !== 'passive';
  g.mmo.sendSkillCast = () => {};
  p.god = true; p.setSheath(held); p.setHeld(held); p.drawWeapon();
  // Software drawing is a frame a second here: leave the picture out while sampling.
  const draw = g.renderer.render; g.renderer.render = () => {};
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const out = { cast: 0, refused: [], bad: [], sink: 0, sinkIn: '', lands: {}, frames: 0 };
  for (const s of Object.values(SKILLS).filter((x) => x.classId === cls && x.kind !== 'passive')) {
    for (let i = 0; i < 6 || (i < 200 && (p.castT > 0 || p.leapArm || p.state !== 'idle')); i++) await frame();
    p.stamina = 999; p.focus = 999; p.mana = 999; p.fury = 999; p.energy = 999; p.cds = {};
    if (!castSkill(g, s.id)) { out.refused.push(s.id); continue; }
    out.cast++;
    let flew = p.leapArm; const vy0 = p.vy;
    while (p.castT > 0) {
      await frame(); out.frames++;
      for (const j of ['legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowR', 'hip', 'upper', 'head', 'heldSlot']) if (!p.model[j].quaternion.toArray().every(Number.isFinite)) out.bad.push(s.id);
      if (flew && !p.leapArm) { flew = false; out.lands[s.id] = { arm: +p.model.armR.rotation.x.toFixed(2), left: +(p.castT).toFixed(2), vy0 }; }
    }
  }
  g.renderer.render = draw;
  return out;
}, { cls, held });
try {
  const only = process.argv[2]?.split(',');
  await Promise.all(Object.entries(HANDS).filter(([c]) => !only || only.includes(c)).map(async ([cls, weapons], i) => {
    const h = await openHunter(['ann', 'bea'][i], `Cast${cls}`, cls);
    for (const held of weapons) {
      const r = await run(h.page, cls, held);
      check(`${cls} with ${held}: every cast plays and every joint stays sound`, r.cast + r.refused.length === 17 && r.refused.every((id) => NEEDS_PREY.includes(id)) && !r.bad.length, `${r.cast} casts, ${r.frames} frames${r.refused.length ? `, no foe for ${r.refused}` : ''}`);
      const down = Object.entries(r.lands);
      if (down.length) check(`${cls} with ${held}: leaps land with time left to rise`, down.every(([id, l]) => l.left > 0.1 && (!['leap', 'worldsplitter'].includes(id) || l.arm > -1.7)), JSON.stringify(r.lands));
    }
  }));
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
