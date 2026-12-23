// The exit gate of every den, from the game's own camera in a local (guest) hunt: where it stands, and how much of
// the hunter it hides on arriving and on walking back out without turning the camera.
// Run: node agent-logs/den-gates/look.mjs <tag>   (ONLY=ice,tide; VIEWS=arrive,leave,turned; OUT=dir; WAIT=ms a view;
//      SHOTS=0 to only measure; LIGHT=1 for what hiding the gate costs; ROOT=another checkout)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/$/, '');
const TAG = process.argv[2] || 'now';
const OUT = process.env.OUT || `${ROOT}/agent-logs/den-gates/shots`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const VIEWS = (process.env.VIEWS || 'arrive,leave').split(',');
const SHOTS = process.env.SHOTS !== '0';
const WAIT = Number(process.env.WAIT || 1500);
const PORT = 4700 + Math.floor(Math.random() * 250);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${ROOT}/.vite-gates`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, fs: { strict: false }, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(() => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  const dens = await page.evaluate(async () => {
    const g = window.__game;
    g.setPhotoMode?.(true);
    window.__cave = await import('/src/world/cave.js');
    // Drawn only for a picture: measuring needs the scene, not the pixels.
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    window.__render = orig;
    g.renderer.render = (...a) => { if (window.__draw) orig(...a); };
    const tick = g.sky.update.bind(g.sky);
    g.sky.update = (...a) => { g.sky.setHour?.(12); return tick(...a); };
    setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
    return g.world.dens.map((d, i) => ({ i, gate: Number.isFinite(d.exitZ), id: (d.kind || d.group.name || d.name).replace(/\W+/g, '-').toLowerCase(), name: d.name }));
  });
  console.log('DENS', dens.map((d) => d.id).join(' '));
  for (const { i, id, name, gate } of dens) {
    if (!gate) { console.log(`${id} has no exit gate (${name})`); continue; }
    if (ONLY && !ONLY.some((o) => id.includes(o))) continue;
    for (const view of VIEWS) {
      const r = await page.evaluate(async ({ i, view }) => {
        const g = window.__game; const den = g.world.dens[i]; const p = g.player;
        if (view === 'arrive' || g.world.den !== den || g.world.realm !== 'cave') {
          if (g.world.realm === 'cave') window.__cave.restoreOverworld(g);
          window.__cave.enterCave(g, den);
          await new Promise((res) => setTimeout(res, 400));
        }
        den.cool = 1e9; // stay in, however close to the gate
        const gate = den.group.children.find((o) => /gate/.test(o.name) && Math.hypot(o.position.x - den.gateX, o.position.z - den.exitZ) < 3) || null;
        if (view !== 'arrive') { // walking back out, 3 m short of the gate, the camera left as it was
          p.pos.x = den.gateX; p.pos.z = den.exitZ - 3.2; p.pos.y = g.world.heightAt(p.pos.x, p.pos.z);
          p.vel?.set?.(0, 0, 0); p.yaw = 0;
          if (view === 'turned') g.cam.targetYaw = Math.PI;
          g.snapCamera();
        }
        for (let k = 0; k < 4; k++) await new Promise((res) => requestAnimationFrame(res));
        const cam = g.camera; cam.updateMatrixWorld();
        const out = { spawn: +(den.exitZ - den.spawn.z).toFixed(1), camPastGate: +(cam.position.z - den.exitZ).toFixed(1), dist: +g.cam.dist.toFixed(1), gate: gate ? gate.name : null, shown: gate ? gate.visible && gate.children[0].visible : null };
        const pool = gate?.getObjectByName('gate-pool');
        if (pool) { // the mark on the ground: drawn or not, and the highest and lowest ground under it from its own height
          const c = pool.getWorldPosition(new cam.position.constructor()); let lo = 9; let hi = -9;
          for (let x = -2; x <= 2; x += 0.5) for (let z = -2; z <= 2; z += 0.5) { const h = g.world.heightAt(c.x + x, c.z + z) - c.y; lo = Math.min(lo, h); hi = Math.max(hi, h); }
          out.mark = [pool.visible, +lo.toFixed(2), +hi.toFixed(2)];
        }
        if (gate) { // how much of the hunter lies behind the gate's stone, swirl or backdrop: a grid over the body
          const ray = new g.ray.constructor();
          const V3 = cam.position.constructor;
          const right = new V3().setFromMatrixColumn(cam.matrixWorld, 0);
          gate.updateMatrixWorld(true);
          let hit = 0; let n = 0;
          for (let a = -1; a <= 1; a++) for (let b = 0; b < 6; b++) {
            const to = new V3(p.pos.x, p.pos.y + 0.2 + b * 0.36, p.pos.z).addScaledVector(right, a * 0.3);
            const dir = to.clone().sub(cam.position); const far = dir.length();
            ray.set(cam.position, dir.normalize()); ray.near = 0.3; ray.far = far - 0.6; n++;
            if (ray.intersectObject(gate, true).length) hit++;
          }
          out.behindGate = `${Math.round(hit / n * 100)}%`;
        }
        return out;
      }, { i, view });
      console.log(`${id} ${view} ${JSON.stringify(r)}${view === 'arrive' ? ` (${name})` : ''}`);
      if (process.env.LIGHT && view === 'arrive') { // what hiding costs: the whole gate (its light too), or all but the light
        const c = await page.evaluate(({ i }) => {
          const g = window.__game; const den = g.world.dens[i];
          const site = g.world.runeGates.find((s) => s.parent === den.group);
          const draw = () => { const n = g.renderer.info.programs.length; const t = performance.now(); window.__render(g.scene, g.camera); g.renderer.getContext().finish(); return { ms: Math.round(performance.now() - t), compiled: g.renderer.info.programs.length - n }; };
          site.show(true); draw(); draw();
          site.show(false); const lightKept = draw(); site.show(true); draw();
          site.group.visible = false; const lightGone = draw(); site.group.visible = true;
          return { lightKept, lightGone };
        }, { i });
        console.log(`${id} light ${JSON.stringify(c)}`);
      }
      if (SHOTS) {
        await page.evaluate(() => { window.__draw = true; });
        await page.setViewportSize({ width: 960, height: 540 });
        await sleep(WAIT);
        await page.screenshot({ path: `${OUT}/${TAG}-${id}-${view}.jpg`, type: 'jpeg', quality: 80, timeout: 180000 });
        await page.setViewportSize({ width: 320, height: 180 });
        await page.evaluate(() => { window.__draw = false; });
      }
    }
  }
} finally {
  if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
  await browser.close();
  await vite.close();
}
process.exit(0);
