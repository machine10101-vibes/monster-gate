// node agent-logs/mage-rogue-anim/live.mjs <mage|rogue> [outDir]
// Live smoke of the core loop with real key presses and the game loop running: idle, walk, turn, attack chain,
// roll and the first skill. Samples the lower foot against the terrain every frame and saves one screenshot per phase.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const classId = process.argv[2] || 'rogue';
const OUT = process.argv[3] || `${ROOT}agent-logs/mage-rogue-anim/live`;
mkdirSync(OUT, { recursive: true });
const port = 4700 + Math.floor(Math.random() * 200);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 420 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${port}/play/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.waitForTimeout(1500);
await page.evaluate((cls) => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Smoker', look: { skin: 1, hair: 2, style: 0, tunic: 1, beard: false }, classId: cls });
  g.charSelect.hideForm?.();
  g.enterWorld(g.roster.chars[0]);
}, classId);
await page.waitForFunction(() => window.__game.started, null, { timeout: 120000 });
await page.waitForTimeout(4000);
await page.evaluate(async () => {
  const g = window.__game;
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  const p = g.player;
  p.god = true;
  p.stamina = 999;
  const box = new THREE.Box3();
  const S = (window.__smoke = { phase: 'idle', rows: {}, pos0: p.pos.clone() });
  const tick = () => {
    const m = p.model;
    p.pivot.updateMatrixWorld(true);
    // The lower foot against the terrain under it, and against the ground the hunter stands on (its own position).
    const gap = (ankle) => { box.setFromObject(ankle); const c = box.getCenter(new THREE.Vector3()); return [box.min.y - g.world.heightAt(c.x, c.z), box.min.y - p.pos.y]; };
    const a = gap(m.ankleL);
    const b = gap(m.ankleR);
    const lo = Math.min(a[0], b[0]);
    const own = Math.min(a[1], b[1]);
    const r = (S.rows[S.phase] ||= { n: 0, min: 9, max: -9, ownMin: 9, ownMax: -9, prop: 0, states: {} });
    r.n++;
    r.states[p.state] = 1;
    // Standing on a prop (a deck, a step) puts the hunter above the terrain.
    r.prop = Math.max(r.prop, p.pos.y - g.world.heightAt(p.pos.x, p.pos.z));
    // A roll lifts the feet on purpose; every other frame counts for the planted foot.
    if (p.state !== 'roll') { r.min = Math.min(r.min, lo); r.max = Math.max(r.max, lo); r.ownMin = Math.min(r.ownMin, own); r.ownMax = Math.max(r.ownMax, own); }
    if (p.state !== 'roll' && lo > 0.1) (S.high ||= []).push({ phase: S.phase, state: p.state, t: +p.stateT.toFixed(2), dur: +(p.stateDur || 0).toFixed(2), lo: +lo.toFixed(3), pivotY: +p.pivot.position.y.toFixed(3), pivotX: +p.pivot.rotation.x.toFixed(2), hipY: +m.hip.position.y.toFixed(3), rollAtk: !!p.rollAttack, step: p.attackStep?.id ?? p.combo });
    p.stamina = 999;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const phase = (name) => page.evaluate((n) => { window.__smoke.phase = n; }, name);
const shot = (name) => page.screenshot({ path: `${OUT}/${classId}-${name}.png` });
await phase('idle'); await page.waitForTimeout(1200); await shot('idle');
await phase('walk'); await page.keyboard.down('KeyW'); await page.waitForTimeout(1200); await shot('walk'); await page.waitForTimeout(800);
await phase('turn'); await page.keyboard.down('KeyD'); await page.waitForTimeout(900); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW');
await phase('stop'); await page.waitForTimeout(900);
const moved = await page.evaluate(() => window.__game.player.pos.distanceTo(window.__smoke.pos0));
await phase('attack');
for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyJ'); await page.waitForTimeout(i === 1 ? 180 : 360); if (i === 1) { await shot('attack'); await page.waitForTimeout(180); } }
await page.waitForTimeout(700);
await phase('roll'); await page.keyboard.down('KeyW'); await page.keyboard.press('Space'); await page.waitForTimeout(180); await shot('roll'); await page.waitForTimeout(500); await page.keyboard.up('KeyW');
await page.waitForTimeout(700);
await phase('skill');
const castInfo = await page.evaluate(() => {
  const g = window.__game;
  const before = g.player.state;
  return { before, slots: Object.keys(g.player.game?.skillbar?.slots || {}).length };
});
await page.keyboard.press('KeyZ');
await page.waitForTimeout(250); await shot('skill'); await page.waitForTimeout(900);
const res = await page.evaluate(() => {
  const S = window.__smoke;
  const out = {};
  for (const [k, r] of Object.entries(S.rows)) out[k] = { frames: r.n, terrainMin: +r.min.toFixed(3), terrainMax: +r.max.toFixed(3), ownMin: +r.ownMin.toFixed(3), ownMax: +r.ownMax.toFixed(3), onProp: +r.prop.toFixed(3), states: Object.keys(r.states).join(',') };
  return out;
});
console.log(classId, 'moved', moved.toFixed(2), JSON.stringify(castInfo));
console.table(res);
console.log('high feet', JSON.stringify(await page.evaluate(() => window.__smoke.high || [])));
console.log('errors', errs);
await browser.close();
await vite.close();
