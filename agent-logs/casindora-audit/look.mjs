// Casindora in the game itself: a guest hunter stood at each view, the tiles around it built by the game's own streamer,
// the loop turned by hand (so nothing waits on software drawing), one frame drawn and kept.
// Run: SERVER=http://127.0.0.1:4502 node agent-logs/casindora-audit/look.mjs <views.json> <out-dir>
//      (serve first: node agent-logs/monster-attacks/film.mjs serve 4502)   PART=0/2 takes every second view.
// A view: { name, at: [X, Z] continent cells the hunter stands at, cam: [X, up, Z], to: [X, Z], far: true for no fog }.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [VIEWS, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const [part, parts] = (process.env.PART || '0/1').split('/').map(Number);
const views = JSON.parse(readFileSync(VIEWS, 'utf8')).filter((_, i) => i % parts === part);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const logs = [];
const t0 = Date.now();
const took = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
const [VW, VH] = (process.env.SIZE || '1280x720').split('x').map(Number);
try {
  const page = await (await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: Number(process.env.SCALE || 1) })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
  await page.addInitScript((q) => { localStorage.setItem('mg-quality', q); localStorage.setItem('mg-quality-choice-v2', '1'); }, process.env.QUALITY || 'high');
  await page.goto(`${process.env.SERVER}/?debug=1&photo=1&hour=${process.env.HOUR || 13}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 100000 });
  await page.evaluate(async () => {
    const g = window.__game;
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.up.set(...(c.up || [0, 1, 0])); cam.lookAt(...c.to); if (c.far) { scene.fog.near = 4000; scene.fog.far = 9000; cam.far = 3000; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  console.log('in the world after', took());
  await page.evaluate(async (hour) => {
    const g = window.__game;
    const { CAS_ORIGIN } = await import('/src/data/casindora.js');
    let queue = [];
    let now = performance.now();
    const base = Date.now() - now;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    await new Promise((r) => setTimeout(r, 300));
    // The clock stands still inside a frame, so the streamer builds every tile it wants before the frame ends.
    performance.now = () => now;
    Date.now = () => base + now;
    if (!queue.length) queue.push(g.loop);
    const setHour = g.sky.setHour.bind(g.sky);
    g.sky.setHour = () => setHour(hour);
    g.setPhotoMode?.(true);
    window.__turn = (frames) => {
      for (let k = 0; k < frames; k++) {
        now += 1000 / 30;
        const run = queue;
        queue = [];
        const p = g.player;
        p.hp = p.maxHp; p.dead = false;
        if (window.__at) { p.pos.x = window.__at[0]; p.pos.z = window.__at[1]; p.pos.y = Math.max(g.world.heightAt(...window.__at), 0.3); p.vel?.set?.(0, 0, 0); }
        for (const fn of run) fn(now);
      }
    };
    window.__view = (v) => {
      const wx = (X) => X + CAS_ORIGIN.x, wz = (Z) => Z + CAS_ORIGIN.z;
      window.__at = [wx(v.at[0]), wz(v.at[1])];
      window.__turn(3);
      // Monsters and folk are not what is being looked at.
      for (const m of g.monsters || []) m.obj.visible = !!v.life;
      const y = (X, Z) => Math.max(g.world.heightAt(wx(X), wz(Z)), 0.3);
      const up = v.cam[1];
      window.__cam = { at: [wx(v.cam[0]), (v.abs ? 0 : y(v.cam[0], v.cam[2])) + up, wz(v.cam[2])], to: [wx(v.to[0]), y(v.to[0], v.to[1]) + (v.lift || 0), wz(v.to[1])], up: v.down ? [0, 0, -1] : [0, 1, 0], far: !!v.far };
      window.__turn(2);
      return { tiles: g.world.casindora?.tiles?.size ?? g.world.cas?.tiles?.size ?? -1 };
    };
  }, Number(process.env.HOUR || 13));
  for (const v of views) {
    const info = await page.evaluate((v) => window.__view(v), v);
    await page.evaluate(() => { window.__draw = true; window.__turn(1); window.__draw = false; });
    await page.screenshot({ path: `${OUT}/${v.name}.jpg`, type: 'jpeg', quality: 84, timeout: 120000 });
    if (process.env.VERBOSE) console.log(v.name, JSON.stringify(info), took());
  }
} catch (e) {
  logs.push(e.message);
} finally {
  console.log(views.length, 'views;', logs.length ? [...new Set(logs)].slice(0, 12).join('\n') : 'no errors', took());
  await browser.close();
}
process.exit(0);
