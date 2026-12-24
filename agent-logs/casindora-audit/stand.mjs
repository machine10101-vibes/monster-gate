// How far the height things stand at (world.heightAt, world.footAt) lies from the ground as it is drawn, over a
// spread of streamed tiles. Run: SERVER=http://127.0.0.1:4502 node agent-logs/casindora-audit/stand.mjs [cx,cz ...]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const want = process.argv.slice(2).map((s) => s.split(',').map(Number));
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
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
  const out = await page.evaluate(async (want) => {
    const g = window.__game;
    const THREE = await import('/node_modules/three/build/three.module.js');
    const { CAS_ORIGIN, CAS_TILE: T } = await import('/src/data/casindora.js');
    let queue = []; let now = performance.now();
    window.requestAnimationFrame = (fn) => queue.push(fn);
    await new Promise((r) => setTimeout(r, 300));
    performance.now = () => now;
    if (!queue.length) queue.push(g.loop);
    let at = null;
    const turn = (frames) => { for (let k = 0; k < frames; k++) { now += 1000 / 30; const run = queue; queue = []; const p = g.player; p.hp = p.maxHp; p.dead = false; if (at) { p.pos.x = at[0]; p.pos.z = at[1]; p.pos.y = Math.max(g.world.heightAt(...at), 0.3); p.vel?.set?.(0, 0, 0); } for (const fn of run) fn(now); } };
    const world = g.world; const ray = new THREE.Raycaster(); const down = new THREE.Vector3(0, -1, 0);
    const res = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [cx, cz] of want) {
      at = [CAS_ORIGIN.x + cx * T + T / 2, CAS_ORIGIN.z + cz * T + T / 2];
      turn(4);
      const tile = world.casindora.tiles.get(cx + ',' + cz);
      if (!tile) { res.push({ key: cx + ',' + cz, missing: true }); continue; }
      tile.group.updateMatrixWorld(true);
      const ground = tile.group.children[0];
      const d = tile.land.data;
      const stat = { key: cx + ',' + cz, n: 0, plan: [0, 0, 0, 0, 0], foot: [0, 0, 0, 0, 0], worst: [], mine: 0, mineOff: 0 };
      const bin = (v) => (Math.abs(v) < 0.1 ? 0 : Math.abs(v) < 0.25 ? 1 : Math.abs(v) < 0.5 ? 2 : Math.abs(v) < 1 ? 3 : 4);
      for (let k = 0; k < 4000; k++) {
        const x = tile.info.x0 + 2 + rnd() * (T - 4), z = tile.info.z0 + 2 + rnd() * (T - 4);
        const i = Math.floor(z - tile.info.z0) * T + Math.floor(x - tile.info.x0);
        if (d.kind[i] && d.water[i] > d.H[i]) continue;
        ray.set(new THREE.Vector3(x, 500, z), down);
        const hit = ray.intersectObject(ground, true)[0];
        if (!hit) continue;
        const a = world.heightAt(x, z) - hit.point.y, b = world.footAt(x, z) - hit.point.y;
        if (d.zone[i] === 6) { stat.mine++; if (Math.abs(b) > 0.25) stat.mineOff++; continue; }
        stat.n++; stat.plan[bin(a)]++; stat.foot[bin(b)]++;
        if (Math.abs(b) > 0.9) stat.worst.push([(x - CAS_ORIGIN.x).toFixed(1), (z - CAS_ORIGIN.z).toFixed(1), b.toFixed(2)].join(' '));
      }
      stat.worst = stat.worst.slice(0, 4);
      res.push(stat);
    }
    return res;
  }, want);
  console.log('off the drawn ground by:      <0.1   <0.25   <0.5    <1    1+      (points on dry ground that is not a mine wall)');
  for (const s of out) console.log(s.missing ? `${s.key} missing` : `${s.key.padEnd(6)} heightAt ${s.plan.map((v) => String(v).padStart(6)).join(' ')}   footAt ${s.foot.map((v) => String(v).padStart(6)).join(' ')}   mine cells ${s.mine} (${s.mineOff} off)  ${s.worst.join(' | ')}`);
} finally { await browser.close(); }
process.exit(0);
