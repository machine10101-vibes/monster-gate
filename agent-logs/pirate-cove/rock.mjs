// Blacktide Rock and its cave mouth on the Shellbeach coast: fixed-camera pictures at noon in a local (guest) hunt,
// and a walk check made with the game's own step rule and colliders.
//
//   node agent-logs/pirate-cove/rock.mjs            pictures + check, into agent-logs/pirate-cove/
//   VIEWS='name=ax,ay,az|tx,ty,tz;...' node ...      other cameras
//
// The check floods out from the gate's landing over a half-stride grid: the Shellbeach road must be reached, the
// rock must not be climbed, and nobody may get round the gate into the dark behind it.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.env.OUT || fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT || 4373);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const { PIRATE_COVE: V } = await import(`${ROOT}src/data/pirateCove.js`);
const g = V.outer.gate;
const R = V.outer.rock;
const f = [Math.sin(g.yaw), Math.cos(g.yaw)];
const at = (along, across, y) => [g.x + f[0] * along + f[1] * across, y, g.z + f[1] * along - f[0] * across];
const DEFAULT = [
  ['rock-air', at(50, 22, 45), [R.x + 2, 6, R.z + 5]],
  ['rock-mouth', at(17, 3, 5), [g.x, 6.5, g.z]],
  ['rock-shore', at(34, 6, 7), [g.x - 2, 8, g.z - 3]],
  ['rock-sea', [R.x - 36, 20, R.z + 40], [R.x + 2, 10, R.z + 2]],
  ['rock-dock', [-334, 7, 404], [R.x + 4, 10, R.z + 5]],
  ['rock-top', [R.x + 4, 100, R.z + 7], [R.x + 4, 0, R.z + 6.9]],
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

const walk = await page.evaluate(({ g, R, land }) => {
  const W = window.__game.world;
  const S = 0.5;
  const x0 = R.x - R.r - 14, x1 = R.x + R.r + 30, z0 = R.z - R.r - 14, z1 = R.z + R.r + 34;
  const nx = Math.round((x1 - x0) / S), nz = Math.round((z1 - z0) / S);
  const seen = new Uint8Array(nx * nz);
  const free = (x, z) => { const p = { x, z }; return !W.resolve(p, 0.35); };
  const start = [Math.round((land.x - x0) / S), Math.round((land.z - z0) / S)];
  const q = [start];
  seen[start[1] * nx + start[0]] = 1;
  const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
  const out = { cells: 0, road: false, highestOnRock: -9, behindGate: 0, threshold: false, wet: 0, startFree: free(land.x, land.z), startY: W.heightAt(land.x, land.z) };
  while (q.length) {
    const [ix, iz] = q.pop();
    const x = x0 + ix * S, z = z0 + iz * S;
    const y = W.heightAt(x, z);
    out.cells++;
    const along = (x - g.x) * fx + (z - g.z) * fz;
    const across = (x - g.x) * fz - (z - g.z) * fx;
    // The shore round the rock lies under 5; its cliff starts 7.5 over that. Anything reached above 6 is a climb.
    if (Math.hypot(x - R.x, z - R.z) < R.r * 1.2 && y > out.highestOnRock) { out.highestOnRock = y; out.highestAt = [x, z]; }
    if (along < -2.4 && Math.abs(across) < R.mouth.half + 2 && along > -R.mouth.back - 2) out.behindGate++;
    if (Math.abs(across) < 1.5 && along > 0.4 && along < 1.6) out.threshold = true;
    if (y < 0.35) out.wet++;
    const lnd = W.landAt?.(x, z);
    if (lnd?.data?.pathMask && lnd.data.pathMask[(Math.floor(z) - lnd.z0) * 144 + (Math.floor(x) - lnd.x0)] > 0) out.road = true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const jx = ix + dx, jz = iz + dz;
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz || seen[jz * nx + jx]) continue;
      const X = x0 + jx * S, Z = z0 + jz * S;
      if (!W.canStep(X, Z, y) || !free(X, Z)) continue;
      seen[jz * nx + jx] = 1;
      q.push([jx, jz]);
    }
  }
  const dark = W.runeGates.find((s) => s.name === 'cove-gate')?.group.getObjectByName('cove-mouth-dark');
  out.gateY = W.runeGates.find((s) => s.name === 'cove-gate')?.y;
  out.dark = !!dark;
  out.crown = W.heightAt(R.x, R.z);
  out.cleared = (W.gateCleared || []).filter((c) => c.gate === 'cove-gate').length;
  return out;
}, { g, R, land: V.outer.landing });

const problems = [];
if (!walk.startFree) problems.push('the landing is inside a collider');
if (!walk.road) problems.push('the Shellbeach road cannot be reached from the gate');
if (!walk.threshold) problems.push('the gate cannot be walked up to');
if (walk.highestOnRock > 6) problems.push(`the rock can be climbed (reached ${walk.highestOnRock})`);
if (walk.behindGate) problems.push(`${walk.behindGate} cells behind the gate can be reached`);
if (!walk.dark) problems.push('the dark of the cave is not on the gate');
if (walk.crown < R.h - 4) problems.push(`the crown is only ${walk.crown} high`);

for (const [name, a, t] of views) {
  await page.evaluate(({ a, t }) => { window.__cam = { at: a, to: t }; }, { a, t });
  await sleep(1500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(Number(process.env.WAIT || 6000));
  await page.screenshot({ path: `${OUT}${OUT.endsWith('/') ? '' : '/'}${name}.jpg`, type: 'jpeg', quality: 84 });
  await page.setViewportSize({ width: 400, height: 225 });
  console.log('shot', name);
}
const result = { gate: g, landing: V.outer.landing, rock: R, walk, errors: [...new Set(errors)], problems };
writeFileSync(`${OUT}${OUT.endsWith('/') ? '' : '/'}rock-result.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(walk));
if (errors.length) console.log('page errors:', [...new Set(errors)].slice(0, 6).join(' | '));
console.log(problems.length ? `PROBLEMS: ${problems.join('; ')}` : 'ok: the road reaches the gate, the rock cannot be climbed, nobody gets behind the gate');
await browser.close(); await vite.close();
process.exit(problems.length || errors.length ? 1 : 0);
