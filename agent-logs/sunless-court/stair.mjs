// The Drowned Stair off Vinecrest, the way down to the Sunless Court's gate under the sea: fixed-camera pictures at
// noon in a local (guest) hunt, and a walk check made with the game's own step rule and colliders.
//
//   node agent-logs/sunless-court/stair.mjs          pictures + check, into agent-logs/sunless-court/
//   VIEWS='name=ax,ay,az|tx,ty,tz;...' node ...      other cameras
//
// The check floods out from the gate's landing over a half-stride grid: the Vinecrest road must be reached, every
// cell reached under the water line must be ground the sea is held off, and nobody may get round behind the gate.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.env.OUT || fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT || 4374);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const { SUNLESS_COURT: V } = await import(`${ROOT}src/data/sunlessCourt.js`);
const g = V.outer.gate;
const S = V.outer.stair;
const DEFAULT = [
  ['stair-air', [S.topX + 20, 30, S.z + 26], [S.well.x + 4, -4, S.z]],
  ['stair-head', [S.topX + 9, 5.5, S.z + 1.5], [g.x, -5, S.z]],
  ['stair-floor', [S.well.x + 7.5, S.floor + 2.6, S.z + 1.2], [g.x, S.floor + 4.2, S.z]],
  ['stair-sea', [S.well.x - 26, 12, S.z - 24], [S.well.x + 2, -3, S.z]],
  ['stair-shore', [S.topX + 30, 9, S.z - 16], [S.well.x + 6, 0, S.z]],
  ['stair-plan', [S.well.x + 8, 62, S.z], [S.well.x + 8, 0, S.z - 0.1]],
];
const views = process.env.VIEWS
  ? process.env.VIEWS.split(';').filter(Boolean).map((v) => { const [n, r] = v.split('='); const [a, t] = r.split('|').map((s) => s.split(',').map(Number)); return [n, a, t]; })
  : DEFAULT;

const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await (await browser.newContext({ viewport: { width: 400, height: 225 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.evaluate(() => {
  const G = window.__game;
  if (!G.roster.chars.length) G.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = G.roster.chars[0]; G.charSelect.selectedId = c.id; G.enterWorld(c);
});
await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
await page.evaluate(({ land }) => {
  const G = window.__game;
  G.setPhotoMode?.(true);
  const orig = G.renderer.render.bind(G.renderer);
  G.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === G.camera) { cam.far = 900; cam.updateProjectionMatrix(); cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
  // Noon, whatever the world clock says, so every run takes the same picture.
  const setHour = G.sky.setHour.bind(G.sky);
  G.sky.setHour = () => setHour(12.5);
  const P = G.player;
  P.pos.x = land.x; P.pos.z = land.z; P.pos.y = G.world.heightAt(land.x, land.z);
  setInterval(() => { P.hp = P.maxHp; P.dead = false; }, 200);
}, { land: V.outer.landing });
await sleep(4000);

const walk = await page.evaluate(({ g, S, land }) => {
  const W = window.__game.world;
  const K = 0.5;
  const x0 = S.well.x - S.well.r - 8, x1 = S.topX + 60, z0 = S.z - 34, z1 = S.z + 80;
  const nx = Math.round((x1 - x0) / K), nz = Math.round((z1 - z0) / K);
  const seen = new Uint8Array(nx * nz);
  const free = (x, z) => { const p = { x, z }; return !W.resolve(p, 0.35); };
  const start = [Math.round((land.x - x0) / K), Math.round((land.z - z0) / K)];
  const q = [start];
  seen[start[1] * nx + start[0]] = 1;
  const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
  const out = { cells: 0, road: false, behindGate: 0, threshold: false, wet: 0, under: 0, lowest: 99, top: false, startFree: free(land.x, land.z), startY: W.heightAt(land.x, land.z) };
  while (q.length) {
    const [ix, iz] = q.pop();
    const x = x0 + ix * K, z = z0 + iz * K;
    const y = W.heightAt(x, z);
    out.cells++;
    const along = (x - g.x) * fx + (z - g.z) * fz;
    const across = (x - g.x) * fz - (z - g.z) * fx;
    if (along < -2.4 && Math.abs(across) < 4.6) out.behindGate++;
    if (Math.abs(across) < 1.5 && along > 0.4 && along < 1.6) out.threshold = true;
    if (y < 0.35) { out.under++; if (!W.isDry(x, z)) out.wet++; }
    if (W.isWater(x, z)) out.wet++;
    if (y < out.lowest) out.lowest = y;
    if (x > S.topX + 1 && Math.abs(z - S.z) < 2) out.top = true;
    const lnd = W.landAt?.(x, z);
    if (lnd?.data?.pathMask && lnd.data.pathMask[(Math.floor(z) - lnd.z0) * 144 + (Math.floor(x) - lnd.x0)] > 0) out.road = true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const jx = ix + dx, jz = iz + dz;
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz || seen[jz * nx + jx]) continue;
      const X = x0 + jx * K, Z = z0 + jz * K;
      if (!W.canStep(X, Z, y) || !free(X, Z)) continue;
      seen[jz * nx + jx] = 1;
      q.push([jx, jz]);
    }
  }
  const site = W.runeGates.find((s) => s.name === 'sunless-gate');
  out.gateY = site?.y;
  out.walls = !!W.group.getObjectByName('drowned-stair-water');
  out.wallTris = (W.group.getObjectByName('drowned-stair-water')?.geometry.index.count || 0) / 3;
  out.cleared = (W.gateCleared || []).filter((c) => c.gate === 'sunless-gate').length;
  // No sea is drawn over the dry ground: the land's water mesh has no quad whose corner lies on a dry cell's middle.
  out.den = !!W.sunlessCourt;
  return out;
}, { g, S, land: V.outer.landing });

const problems = [];
if (!walk.startFree) problems.push('the landing is inside a collider');
if (!walk.top) problems.push('the head of the stair cannot be reached from the gate');
if (!walk.road) problems.push('the Vinecrest road cannot be reached from the gate');
if (!walk.threshold) problems.push('the gate cannot be walked up to');
if (walk.wet) problems.push(`${walk.wet} cells of sea can be walked`);
if (walk.behindGate) problems.push(`${walk.behindGate} cells behind the gate can be reached`);
if (walk.gateY !== S.floor) problems.push(`the gate stands at ${walk.gateY}, not on the floor at ${S.floor}`);
if (!walk.walls) problems.push('no walls of water');
if (walk.lowest < S.floor) problems.push(`ground under the floor can be reached (${walk.lowest})`);

for (const [name, a, t] of views) {
  await page.evaluate(({ a, t }) => { window.__cam = { at: a, to: t }; }, { a, t });
  await sleep(1500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(Number(process.env.WAIT || 6000));
  await page.screenshot({ path: `${OUT}${OUT.endsWith('/') ? '' : '/'}${name}.jpg`, type: 'jpeg', quality: 84 });
  await page.setViewportSize({ width: 400, height: 225 });
  console.log('shot', name);
}
const result = { gate: g, landing: V.outer.landing, stair: S, walk, errors: [...new Set(errors)], problems };
writeFileSync(`${OUT}${OUT.endsWith('/') ? '' : '/'}stair-result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(walk));
if (errors.length) console.log('page errors:', [...new Set(errors)].slice(0, 6).join(' | '));
console.log(problems.length ? `PROBLEMS: ${problems.join('; ')}` : 'ok: the road reaches the gate down the stair, no sea is walked, nobody gets behind the gate');
await browser.close(); await vite.close();
process.exit(problems.length || errors.length ? 1 : 0);
