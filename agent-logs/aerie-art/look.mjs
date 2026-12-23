// Pictures of the Thunderhold Aerie from fixed cameras, in a local (guest) hunt, and the den's triangle and mesh counts.
// Run: node agent-logs/aerie-art/look.mjs <tag>   (ONLY=arena,boss to pick views; OUT=dir; WAIT=ms per view;
//      HOUR=0 to pin another hour than noon; DIAG=1 for the sky, fog, gate and wind-feather read-outs.)
// A full run takes 6 to 8 minutes here. The gate views outside (gate, gate-cairn, gate-game) are shot only when named.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/aerie-art/shots`;
const PORT = 5000 + Math.floor(Math.random() * 300);
const TAG = process.argv[2] || 'after';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 5000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const V = (await import(`${ROOT}/src/data/skyrendDen.js`)).SKYREND_DEN;
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${ROOT}/.vite-aerie`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/403|404/.test(m.text())) logs.push(`${m.type()} ${m.text()}`); });
try {
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async () => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate(() => {
    const g = window.__game;
    g.setPhotoMode?.(true);
    // The den's light follows World 1's clock: pin it to noon so before and after are in the same light.
    g.sky.setHour = () => {}; g.sky.hour = 12;
    window.__pinHour = (h) => { delete g.sky.setHour; g.sky.setHour(h); g.sky.setHour = () => {}; };
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#hurt-flash,#faint{display:none!important}' }));
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (cam === g.camera) window.__realCamZ = cam.position.z;
      if (window.__flash != null && g.world.den?.group.userData.storm) g.world.den.group.userData.storm.flash.value = window.__flash;
      if (window.__forceGate) { const gate = g.world.den?.group.getObjectByName('skyrend-den-gate'); if (gate) gate.visible = true; }
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    const assign = g.sky.assignTorchLights.bind(g.sky);
    g.sky.assignTorchLights = (lights, x, z) => (window.__cam ? assign(lights, window.__cam.to[0], window.__cam.to[2]) : assign(lights, x, z));
    setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
  });
  const G = V.outer.gate;
  const GATE_VIEWS = {
    'gate': [[G.x + 6, G.z], [G.x + 15, V.outer.y + 6, G.z + 7], [G.x - 2, V.outer.y + 3.5, G.z - 3]],
    'gate-cairn': [[G.x + 6, G.z], [G.x + 3.5, V.outer.y + 5.5, G.z + 15], [G.x - 5.5, V.outer.y + 2.6, G.z + 6.5]],
    'gate-game': [[G.x + 5, G.z], null, null],
  };
  const snap = async (name, [x, z], at, to) => {
    await page.evaluate(({ x, z, at, to, name }) => {
      const g = window.__game; const p = g.player;
      p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
      if (at) window.__cam = { at, to };
      else { window.__cam = null; p.yaw = Math.PI; g.cam.targetYaw = g.world.realm === 'cave' ? 0 : Math.PI / 2; g.cam.yaw = g.cam.targetYaw; }
      // Round 2 extras. A telegraph ring and band on the fight floor, as Skyrend's windups draw them:
      // (Photo mode hides telegraphs, so it is off for that one view only.)
      g.photoMode = name !== 'game-tele';
      if (name === 'game-tele') {
        const y = g.world.heightAt(x, z);
        g.fx.telegraph(x + 6, y, z - 5, 0, 'circle', 5.5, 5.5, 0x6ab8ff, 14);
        g.fx.telegraph(x - 6, y, z - 2, 0.5, 'line', 3.4, 11, 0x6ab8ff, 14);
      }
      // ...and the round-1 `entry` camera, behind the exit gate, with the gate shown as it was before 892d9507
      // taught the den to hide it from a camera behind it (which is how that picture came out red).
      window.__forceGate = name === 'entry-red';
      // ...and the cliffs at the height of a far lightning flash (0.5) and of a strike on the spires (0.8).
      window.__flash = name === 'flash-far' ? 0.5 : name === 'flash-near' ? 0.8 : null;
    }, { x, z, at, to, name });
    await sleep(1500);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(WAIT);
    if (process.env.DIAG) console.log(name, await page.evaluate(() => { const g = window.__game; let gate = null; g.world.den?.group.traverse((o) => { if (o.name === 'skyrend-den-gate' && !gate) gate = o; }); let top = gate; while (top && top.parent !== g.world.den.group) top = top.parent; return JSON.stringify({ realCamZ: window.__realCamZ, dist: g.cam.dist, gateVisible: top?.visible, gateZ: top?.position.z }); }));
    await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 80 });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot', name);
  };
  // The gate on Highreach Downs, before going in.
  for (const [name, [pos, at, to]] of Object.entries(GATE_VIEWS)) {
    if (!ONLY || !ONLY.includes(name)) continue;
    await snap(name, pos, at, to);
  }
  const info = await page.evaluate(async () => {
    const g = window.__game;
    const { enterCave } = await import('/src/world/cave.js');
    const den = g.world.skyrendDen;
    enterCave(g, den);
    g.player.hurt = () => {};
    window.__posts = g.monsters.map((m) => ({ m, x: m.x, z: m.z, yaw: m.yaw }));
    setInterval(() => { for (const p of window.__posts) { if (p.m.dead) continue; p.m.x = p.x; p.m.z = p.z; p.m.state = 'idle'; p.m.yaw = p.yaw; } }, 30);
    await new Promise((r) => setTimeout(r, 1500));
    let tris = 0; let meshes = 0; let other = 0;
    den.group.traverse((o) => {
      if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }
      else if (o.isPoints || o.isLine) other++;
    });
    const by = {};
    den.group.traverse((o) => { if (o.isMesh) { const n = o.name || o.parent?.name || 'terrain/other'; const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); by[n] = by[n] || [0, 0]; by[n][0] += t; by[n][1]++; } });
    const inst = [];
    den.group.traverse((o) => { if (o.isInstancedMesh && o.name === 'skyrend-scatter') inst.push(`${o.geometry.index.count / 3}x${o.count}`); });
    by.scatterEach = inst.join(' ');
    return { realm: g.world.realm, lights: den.lights.length, tris, meshes, other, monsters: g.monsters.filter((m) => den.contains(m.x, m.z)).length, paintMs: globalThis.__aeriePaintMs, by };
  });
  console.log(JSON.stringify(info));
  const L = (x, z) => [V.ox + x, V.oz + z];
  const C = (x, y, z) => [V.ox + x, y, V.oz + z];
  // [where the hunter stands, the camera, what it looks at, freeze the monsters where they roost]
  const VIEWS = {
    // (Round 1 stood this camera at z 177.5, behind the exit gate: whenever the gate was showing, the picture was
    // taken through its red portal and came out washed red.)
    'entry': [L(45, 171), C(45, 8.5, 175.6), C(44, 4, 160)],
    'gallery': [L(42, 164), C(46, 9, 166), C(36, 3.5, 150)],
    'roost': [L(38, 153), C(37, 8, 154), C(28, 3, 142)],
    'roost-2': [L(52, 116), C(50, 9, 118), C(61, 3, 106)],
    'minion': [L(38, 153), C(31.5, 4, 145.5), C(27.5, 3, 143)],
    'arena': [L(45, 68), C(45, 15, 66), C(45, 4, 34)],
    'arena-high': [L(45, 68), C(63, 26, 58), C(42, 2, 30)],
    'boss': [L(45, 68), C(55, 7, 46), C(45, 6, 34)],
    'boss-game': [L(45, 68), C(45, 11, 52), C(45, 4.5, 34)],
    'nest': [L(45, 68), C(52, 10, 30), C(45, 3, 11)],
    'spire': [L(45, 68), C(58, 6, 44), C(70, 9, 30)],
    'edge': [L(45, 68), C(52, 7, 46), C(76, 4, 38)],
    'west': [L(45, 68), C(50, 12, 50), C(14, 3, 36)],
    'wall': [L(45, 68), C(45, 9, 50), C(22, 9, 20)],
    'tops': [L(45, 68), C(45, 30, 62), C(45, 12, 2)],
    'stacks': [L(45, 68), C(27, 11, 44), C(6, 5, 38)],
    'stacks-east': [L(45, 68), C(62, 12, 46), C(84, 5, 36)],
    'sea': [L(45, 68), C(24, 22, 40), C(4, -6, 40)],
    // Round 2: the game's own follow camera (no fixed camera), the hunter looking north.
    'game-entry': [L(45, 168), null, null],
    'game-gallery': [L(38, 157), null, null],
    'game-roost': [L(30, 146), null, null],
    'game-roost-2': [L(60, 110), null, null],
    'game-mouth': [L(45, 66), null, null],
    'game-boss': [L(45, 44), null, null],
    'game-west': [L(24, 42), null, null],
    'game-edge': [L(19.5, 37), null, null],
    'game-tele': [L(45, 44), null, null],
    'flash-far': [L(30, 146), null, null],
    'flash-near': [L(45, 68), C(45, 9, 50), C(22, 9, 20)],
    'entry-red': [L(45, 171), C(45, 8.5, 177.5), C(44, 4, 160)],
    'game-east': [L(68, 40), null, null],
    'game-nest': [L(45, 25), null, null],
  };
  if (!ONLY || ONLY.includes('arrive')) {
    await sleep(1500);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(2500);
    await page.screenshot({ path: `${OUT}/${TAG}-arrive.jpg`, type: 'jpeg', quality: 80 });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot arrive');
  }
  // HOUR=0 (or any hour) re-pins the clock once inside, to see the aerie's own light hold at night.
  if (process.env.HOUR) await page.evaluate((h) => window.__pinHour(h), +process.env.HOUR);
  for (const [name, [pos, at, to]] of Object.entries(VIEWS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    await snap(name, pos, at, to);
  }
  if (process.env.DIAG) console.log('wind feathers', await page.evaluate(async () => {
    const g = window.__game; const w = g.world.den.group.getObjectByName('skyrend-wind-feathers');
    const at = () => Array.from(w.instanceMatrix.array.slice(12, 15)).map((n) => +n.toFixed(2)).join(',');
    const a = at(); await new Promise((r) => setTimeout(r, 700)); return `${w.count} instances; #0 at ${a} then ${at()}`;
  }));
  if (process.env.DIAG) console.log(await page.evaluate(() => {
    const g = window.__game; const out = [];
    g.scene.traverse((o) => { if ((o.isMesh || o.isSprite) && o.visible && o.material?.transparent) { let v = true; for (let p = o; p; p = p.parent) v = v && p.visible; if (v) out.push([o.name || o.parent?.name || o.type, o.material.color?.getHexString?.(), +(o.material.opacity ?? 1).toFixed(2), o.position.toArray().map((n) => +n.toFixed(1)).join(','), o.scale.x.toFixed(1)].join(' ')); } });
    const dom = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 300 && r.height > 180 && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0 && (c.backgroundImage !== 'none' || c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.filter !== 'none'); }).map((e) => `${e.tagName}#${e.id}.${e.className} ${getComputedStyle(e).backgroundColor} ${getComputedStyle(e).backgroundImage.slice(0, 60)} ${getComputedStyle(e).filter}`);
    return JSON.stringify({ hour: g.sky.hour, ember: g.sky.ember, fog: g.sky.fog.color.getHexString(), bg: g.scene.background.getHexString(), hemi: g.sky.hemi.color.getHexString(), sun: g.sky.sun.color.getHexString(), hp: g.player.hp, out: out.slice(0, 60), dom }, null, 1);
  }));
  if (logs.length) console.log([...new Set(logs)].slice(0, 30).join('\n'));
} finally {
  await browser.close();
  await vite.close();
}
process.exit(0);
