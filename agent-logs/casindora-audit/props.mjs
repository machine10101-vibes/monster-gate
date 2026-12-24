// Every prop the dressing places on Casindora, measured against the ground as it is drawn: standing in the air, sunk,
// in water, on a road, or inside another. The game's own streamer builds each tile; the tool listens to world.place.
// Run: SERVER=http://127.0.0.1:4502 node agent-logs/casindora-audit/props.mjs <out.json> [PART=0/2]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const OUT = process.argv[2];
const [part, parts] = (process.env.PART || '0/1').split('/').map(Number);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const took = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
const logs = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`${process.env.SERVER}/?debug=1&photo=1&hour=13`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 100000 });
  await page.evaluate(async () => {
    const g = window.__game;
    g.renderer.render = () => undefined;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  const tiles = await page.evaluate(async () => {
    const g = window.__game;
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { CAS_ORIGIN, CAS_TILE: T } = await import('/src/data/casindora.js');
    let queue = [];
    let now = performance.now();
    window.requestAnimationFrame = (fn) => queue.push(fn);
    await new Promise((r) => setTimeout(r, 300));
    performance.now = () => now;
    if (!queue.length) queue.push(g.loop);
    window.__turn = (frames) => { for (let k = 0; k < frames; k++) { now += 1000 / 30; const run = queue; queue = []; const p = g.player; p.hp = p.maxHp; p.dead = false; if (window.__at) { p.pos.x = window.__at[0]; p.pos.z = window.__at[1]; p.pos.y = Math.max(g.world.heightAt(...window.__at), 0.3); p.vel?.set?.(0, 0, 0); } for (const fn of run) fn(now); } };
    const world = g.world;
    // Names of the models, by the list of parts that is placed.
    const names = new Map();
    const walk = (o, path, depth) => { if (!o || depth > 3) return; if (Array.isArray(o) && o[0]?.geo) { if (!names.has(o)) names.set(o, path); return; } if (typeof o === 'object' && !o.isBufferGeometry) for (const k of Object.keys(o)) walk(o[k], path ? `${path}.${k}` : k, depth + 1); };
    walk(world.models, '', 0);
    const boxes = new Map();
    const boxOf = (parts) => { let b = boxes.get(parts); if (!b) { b = new THREE.Box3(); for (const p of parts) { if (!p?.geo) continue; if (!p.geo.boundingBox) p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } boxes.set(parts, b); } return b; };
    window.__placed = [];
    const place = world.place.bind(world);
    world.place = (parts, x, y, z, rot = 0, scale = 1, opts = {}) => {
      if (Array.isArray(parts) && window.__rec) { const b = boxOf(parts); window.__placed.push({ n: names.get(parts) || parts.name || parts.treeType || '?', x, y, z, s: scale, sy: opts.scaleY ?? scale, lo: b.min.y, hi: b.max.y, r: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, cover: !!opts.cover || !!opts.detail }); }
      return place(parts, x, y, z, rot, scale, opts);
    };
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    window.__tile = (cx, cz) => {
      const stream = world.casindora;
      window.__placed = [];
      // Only this tile is recorded: its neighbours are built first, without the ear on.
      const key = cx + ',' + cz;
      if (stream.tiles.has(key)) stream.unload(key);
      window.__at = [CAS_ORIGIN.x + cx * T + T / 2, CAS_ORIGIN.z + cz * T + T / 2];
      const start = stream.startJob.bind(stream);
      stream.startJob = function (info) { window.__rec = info.key === key; return start(info); };
      // startJob is a generator: recording has to follow the job that is running.
      const orig = stream.dressContext.bind(stream);
      stream.dressContext = (tile) => { window.__rec = tile.info.key === key; return orig(tile); };
      window.__turn(4);
      window.__rec = false;
      stream.startJob = start; stream.dressContext = orig;
      const tile = stream.tiles.get(key);
      if (!tile) return { key, missing: true };
      tile.group.updateMatrixWorld(true);
      const ground = tile.group.children[0];
      const d = tile.land.data;
      const out = [];
      for (const p of window.__placed) {
        const lx = Math.floor(p.x - tile.info.x0), lz = Math.floor(p.z - tile.info.z0);
        if (lx < 0 || lz < 0 || lx >= T || lz >= T) continue;
        const i = lz * T + lx;
        ray.set(new THREE.Vector3(p.x, 400, p.z), down);
        const hit = ray.intersectObject(ground, true)[0];
        const drawn = hit ? hit.point.y : null;
        out.push({ ...p, i, gh: world.heightAt(p.x, p.z), drawn, water: d.water[i], kind: d.kind[i], road: d.pathMask[i], top: d.drawn.top[i], slope: d.slope[i] });
      }
      return { key, placed: out, code: tile.code };
    };
    const want = [];
    for (const c of world.casindora.candidates) want.push([c.cx, c.cz]);
    return want;
  });
  const all = [];
  for (const [i, [cx, cz]] of tiles.entries()) {
    if (i % parts !== part) continue;
    const r = await page.evaluate(([a, b]) => window.__tile(a, b), [cx, cz]);
    if (r.placed?.length) all.push(r);
    if (process.env.VERBOSE) console.log(r.key, r.placed?.length, took());
  }
  writeFileSync(OUT, JSON.stringify(all));
  console.log(all.length, 'tiles with props,', all.reduce((n, t) => n + t.placed.length, 0), 'props', took());
} catch (e) {
  logs.push(e.message + (e.stack || ''));
} finally {
  if (logs.length) console.log([...new Set(logs)].slice(0, 12).join('\n'));
  await browser.close();
}
process.exit(0);
