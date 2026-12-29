/**
 * The mounts where hunters meet them in the game: ridden (standing and at a gallop) beside another hunter on the same
 * mount, in the menus' pictures, on the riding stable's panel, and the two that live at the stable.
 *
 *   node agent-logs/mounts/ingame.mjs [out-dir]     ROOT another checkout, TAG, PORT, ONLY=horse,dash, SHOW=ride,menu,panel,stable DO=rear:2.4,graze:3 (a habit of theirs, so many seconds into it)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/mounts/shots`;
const TAG = process.env.TAG || 'now';
const PORT = +(process.env.PORT || 4793);
const KINDS = process.env.ONLY?.split(',') || ['horse', 'alpha', 'dash', 'solana', 'klever', 'cronos', 'battleraptor', 'battlebeetle'];
const SHOW = process.env.SHOW?.split(',') || ['ride', 'menu', 'panel', 'stable'];
const SIZE = { width: +(process.env.W || 1000), height: +(process.env.H || 700) };
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-ride-${PORT}`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const say = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`, ...a);
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  say('loaded');
  if (SHOW.includes('menu')) for (const k of KINDS) {
    const pic = await page.evaluate(async (id) => {
      const { renderThumbNow } = await import('/src/ui/catalog.js');
      const p = renderThumbNow({ kind: 'mount', id }, 512);
      return typeof p === 'string' ? p : p?.toDataURL?.('image/png') || '';
    }, k);
    if (pic.startsWith('data:')) writeFileSync(`${OUT}/menu-${k}-${TAG}.png`, Buffer.from(pic.split(',')[1], 'base64'));
    else console.error('no menu picture for', k);
  }
  await page.evaluate(async () => {
    const g = window.__game;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
    while (!g.started) await new Promise((r) => setTimeout(r, 200));
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    window.__at = [426, 146];
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      const v = window.__view;
      if (v && cam === g.camera) {
        const p = g.player.obj.position; const a = g.player.yaw + v.turn;
        const s = v.side || 0;
        const q = { x: p.x + Math.cos(g.player.yaw) * s, z: p.z - Math.sin(g.player.yaw) * s };
        cam.position.set(q.x + Math.sin(a) * v.back, p.y + v.up, q.z + Math.cos(a) * v.back);
        cam.lookAt(q.x, p.y + v.look, q.z); cam.updateMatrixWorld(true);
      }
      const out = orig(scene, cam);
      // The picture is taken off the canvas the moment the world is drawn on it.
      if (cam === g.camera && !g.renderer.getRenderTarget() && window.__shot && --window.__frames <= 0) {
        window.__draw = false;
        const done = window.__shot; window.__shot = null;
        done(g.renderer.domElement.toDataURL('image/jpeg', 0.92));
      }
      return out;
    };
    // On the road in front of the riding stable, and nothing puts the rider down again.
    const P = g.player;
    // Always noon, so two checkouts can be laid side by side.
    const setHour = g.sky.setHour.bind(g.sky);
    g.sky.setHour = () => setHour(12);
    g.sky.setHour();
    let was = performance.now();
    // At a pace the two cover the ground they go over: a hoof stays where it was set down.
    setInterval(() => { const now = performance.now(); const go = (window.__pace || 0) * Math.min(0.1, (now - was) / 1000); was = now; window.__at = [window.__at[0] + Math.sin(0.4) * go, window.__at[1] + Math.cos(0.4) * go]; const [x, z] = window.__at; P.pos.x = x; P.pos.z = z; P.pos.y = g.world.heightAt(x, z); P.yaw = 0.4; }, 30);
    g.dismount = () => false;
    let pace = 0;
    Object.defineProperty(P, 'speed', { get: () => window.__pace ?? pace, set: (v) => { pace = v; } });
    // Another hunter on the same mount, two and a half metres to the left, told by acts as World 1 tells them.
    const { RemoteHunter } = await import('/src/entities/remote.js');
    const { cleanAct } = await import('/src/net/hunterAct.js');
    const r = new RemoteHunter(g, 'shot-mate', 'Bea');
    r.driven = true;
    window.__mate = r;
    let last = performance.now();
    window.__mount = null;
    setInterval(() => {
      const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const y = P.yaw; const [x, z] = window.__at;
      const m = { x: x + Math.cos(y) * 2.7, z: z - Math.sin(y) * 2.7 };
      r.present({ x: m.x, y: g.world.heightAt(m.x, m.z), z: m.z, yaw: y, move: 0, anim: 0, hp: 20, act: cleanAct({ s: 'idle', t: 1, d: 0, c: 0, hk: null, gr: 1, mt: window.__mount }) });
      r.update(dt);
    }, 30);
    g.setPhotoMode?.(true);
  });
  say('in the world');
  const shot = async (name, view) => {
    await page.setViewportSize(SIZE);
    const url = await page.evaluate((v) => new Promise((done, fail) => {
      window.__view = v; window.__frames = 3; window.__shot = done; window.__draw = true;
      setTimeout(() => fail(new Error('no picture')), 40000);
    }), view);
    writeFileSync(`${OUT}/${name}-${TAG}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
    await page.setViewportSize({ width: 320, height: 180 });
  };
  if (SHOW.includes('ride')) for (const k of KINDS) {
    await page.evaluate((k) => { window.__game.player.setMount(k); window.__mount = k; }, k);
    await page.waitForFunction((k) => window.__mate.body.mountKind === k, k, { timeout: 30000 });
    await shot(`ride-${k}`, { turn: 0.75, back: 6.6, up: 2.5, look: 1.3, side: 1.3 });
    // At a gallop: the same rider with the ground running under them.
    await page.evaluate(() => { window.__from = window.__at; window.__at = [window.__at[0] - Math.sin(0.4) * 14, window.__at[1] - Math.cos(0.4) * 14]; window.__pace = 11; });
    await page.waitForTimeout(900);
    await shot(`gallop-${k}`, { turn: -1.15, back: 5.4, up: 2, look: 1.25 });
    await page.evaluate(() => { window.__pace = null; window.__at = window.__from; });
    for (const one of process.env.DO?.split(',') || []) {
      const [name, at] = one.split(':');
      await page.evaluate(async ({ name, at }) => {
        const { HABITS } = await import('/src/world/horseMoves.js');
        for (const b of [window.__game.player, window.__mate.body]) Object.assign(b.mountModel.manner, { habits: { [name]: 1 }, ways: { [name]: (h, s, side) => HABITS[name](h, at, side) } });
      }, { name, at: +at });
      await page.waitForTimeout(2600);
      await shot(`${name}-${k}`, { turn: -0.95, back: 7.4, up: 1.7, look: 1.8, side: 1.3 });
    }
    say(k, await page.evaluate(() => [window.__game.player.mountKind, window.__mate.body.mountKind].join(' / ')));
  }
  if (SHOW.includes('stable')) {
    await page.evaluate(() => { window.__game.player.setMount(null); window.__mount = null; window.__game.player.obj.visible = false; });
    await page.waitForFunction(() => window.__game.world.ridingStable?.horses.alpha, null, { timeout: 60000 });
    // Beside the stable: its inside is drawn only for a hunter within sixty metres.
    await page.evaluate(() => { const { centre } = window.__game.world.ridingStable; window.__at = [centre.x + 14, centre.z + 14]; });
    await page.waitForFunction(() => window.__game.world.ridingStable.stable.interior.visible, null, { timeout: 30000 });
    for (const id of ['horse', 'alpha']) {
      // Stood back from each display horse, looking at it from the front quarter.
      await page.evaluate((id) => {
        const g = window.__game; const o = g.world.ridingStable.horses[id].root;
        o.updateWorldMatrix(true, false);
        const e = o.matrixWorld.elements; const yaw = Math.atan2(e[8], e[10]);
        const cam = g.camera; const orig = (window.__orig ??= cam.updateMatrixWorld.bind(cam));
        window.__cam = () => { const a = yaw + (id === 'alpha' ? 0.45 : 0.8); const d = id === 'alpha' ? 3.6 : 5.4; cam.position.set(e[12] + Math.sin(a) * d, e[13] + 1.9, e[14] + Math.cos(a) * d); cam.lookAt(e[12] + Math.sin(yaw) * (id === 'alpha' ? 0.9 : 0.2), e[13] + 1.35, e[14] + Math.cos(yaw) * (id === 'alpha' ? 0.9 : 0.2)); orig(true); };
        cam.updateMatrixWorld = (f) => { window.__cam?.(); return orig(f); };
      }, id);
      await shot(`stable-${id}`, { turn: 0, back: 5, up: 2, look: 1 });
    }
    say('stable', await page.evaluate(() => { const g = window.__game; const s = g.world.ridingStable; const p = g.player.pos; return JSON.stringify({ hunter: Math.round(Math.hypot(p.x - s.centre.x, p.z - s.centre.z)), inside: s.stable.interior.visible }); }));
  }
  if (SHOW.includes('panel')) {
    await page.evaluate(() => { window.__cam = null; const g = window.__game; g.setPhotoMode?.(false); g.stableMaster = null; g.openRidingStable({ name: 'Garrow Halden' }); g.hud.closePanel = () => {}; });
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.waitForFunction(() => { const i = [...document.querySelectorAll('.rs-pic > img')]; return i.length >= 8 && i.every((x) => x.src.startsWith('data:')); }, null, { timeout: 60000 });
    const n = await page.evaluate(() => { const g = document.querySelector('.rs-horses'); let b = g; while (b && b.scrollHeight <= b.clientHeight + 4) b = b.parentElement; window.__box = b; return b ? Math.ceil(b.scrollHeight / b.clientHeight) : 1; });
    for (let i = 0; i < Math.min(n, 4); i++) {
      await page.evaluate((i) => { if (window.__box) window.__box.scrollTop = i * window.__box.clientHeight * 0.92; }, i);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/panel-${i + 1}-${TAG}.jpg`, type: 'jpeg', quality: 90, timeout: 60000 });
    }
    say('panel', n);
  }
} finally {
  await browser.close();
  await vite.close();
}
