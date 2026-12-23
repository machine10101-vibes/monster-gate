/**
 * The battle beetle as hunters see it: ridden in the game (standing, at a run, from behind) and in the menus' picture.
 *   node agent-logs/den-monsters/mount.mjs <out-dir>     ROOT another checkout, TAG, PORT, KIND=battlebeetle, W/H
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/den-monsters/shots`;
const KIND = process.env.KIND || 'battlebeetle';
const TAG = process.env.TAG || 'now';
const PORT = +(process.env.PORT || 4791);
const SIZE = { width: +(process.env.W || 800), height: +(process.env.H || 600) };
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-mount-${PORT}`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  const menu = await page.evaluate(async (KIND) => {
    const { renderThumbNow } = await import('/src/ui/catalog.js');
    const pic = renderThumbNow({ kind: 'mount', id: KIND }, 512);
    return typeof pic === 'string' ? pic : pic?.toDataURL?.('image/png') || '';
  }, KIND);
  if (menu.startsWith('data:')) writeFileSync(`${OUT}/mount-menu-${TAG}.png`, Buffer.from(menu.split(',')[1], 'base64'));
  await page.evaluate(async (KIND) => {
    const g = window.__game;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
    while (!g.started) await new Promise((r) => setTimeout(r, 200));
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      const v = window.__view;
      if (v && cam === g.camera) {
        const p = g.player.obj.position; const a = g.player.yaw + v.turn;
        cam.position.set(p.x + Math.sin(a) * v.back, p.y + v.up, p.z + Math.cos(a) * v.back);
        cam.lookAt(p.x, p.y + v.look, p.z); cam.updateMatrixWorld(true);
      }
      return orig(scene, cam);
    };
    // On the road in front of the riding stable, and nothing puts the rider down again.
    const P = g.player;
    setInterval(() => { P.pos.x = 426; P.pos.z = 146; P.pos.y = g.world.heightAt(426, 146); P.yaw = 0.4; }, 30);
    g.dismount = () => false;
    g.player.setMount(KIND);
    g.setPhotoMode?.(true);
  }, KIND);
  const views = { front: { turn: 0.6, back: 6.2, up: 2.3, look: 1.15 }, side: { turn: 1.57, back: 6.2, up: 1.9, look: 1.15 }, back: { turn: 2.6, back: 6, up: 3, look: 1.05 }, near: { turn: 0.95, back: 3.6, up: 2.5, look: 1.15 } };
  for (const [name, v] of Object.entries(views)) {
    await page.evaluate((v) => { window.__view = v; window.__draw = true; }, v);
    await page.setViewportSize(SIZE);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/mount-${name}-${TAG}.jpg`, type: 'jpeg', quality: 90, timeout: 60000 });
    await page.evaluate(() => { window.__draw = false; });
    await page.setViewportSize({ width: 320, height: 180 });
  }
  console.log('mounted:', await page.evaluate(() => window.__game.player.mountKind), 'menu picture:', menu.slice(0, 22) || 'none');
} finally {
  await browser.close();
  await vite.close();
}
