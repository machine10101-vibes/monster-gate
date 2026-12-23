// The two courtyards and the two halls as the running game draws them (one guest, no server): each monster gate in its
// keep, whether it can be walked to from the gatehouse, the hunter walking in, the wards, the views down every hall and
// the way out. Each keep is checked on a page of its own, both at once (about a minute and a half).
// Run: node agent-logs/throne-instances/ingame.mjs <out-dir>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.argv[2] || '/tmp/throne-ingame';
mkdirSync(OUT, { recursive: true });
const PORT = 4231;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
async function check(kind) {
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: Number(process.env.SCALE) || 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/503|Failed to load/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'medium'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
await page.evaluate(() => {
  const g = window.__game; g.playAsGuest();
  if (!g.roster.chars.length) g.roster.create({ name: 'Audit', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
});
await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
await page.evaluate(() => {
  const g = window.__game; g.hud.closePanel?.(); g.setPhotoMode?.(true); g.loop = () => {};
  const hour = g.sky.setHour.bind(g.sky); g.sky.setHour = () => hour(12.5);
  window.stream = () => { const { x, z } = g.player.pos; g.world.parkBeyond(x, z, g.viewDistance()); for (let i = 0; i < 400 && g.world.parked?.length; i++) { const n = g.world.parked.length; g.world.revealAround(x, z, 200); if (g.world.parked.length === n) break; } g.world.updateDetail?.(x, z, 90); };
  window.run = (s) => { for (let i = 0; i < Math.round(s * 20); i++) { if (g.player.dead) break; g.player.hp = g.player.maxHp; g.step(1 / 20, 1 / 20); } };
  window.draw = (at, to) => { if (at) { g.camera.position.set(...at); g.camera.lookAt(...to); g.camera.updateMatrixWorld(true); } g.renderer.render(g.scene, g.camera); return [g.renderer.info.render.triangles, g.renderer.info.render.calls]; };
  g.progress.data.xp && (g.progress.data.xp.strength = 5e6);
});
console.log('ready', Date.now() - t0);
  const info = await page.evaluate(async (kind) => {
    const g = window.__game; const { THRONE_HALLS } = await import('/src/data/throneHalls.js');
    const V = THRONE_HALLS.find((h) => h.kind === kind); const o = V.outer;
    const p = g.player; p.pos.set(o.landing.x, g.world.heightAt(o.landing.x, o.landing.z), o.landing.z);
    window.stream(); window.run(1.5); window.stream();
    // What stands on the way from the gatehouse to the gate: the courtyard must be walkable up to its mouth.
    const s = Math.sin(o.gate.yaw), c = Math.cos(o.gate.yaw);
    const open = [];
    for (let k = 1; k < 20; k++) { const x = o.gate.x + s * k, z = o.gate.z + c * k; open.push(g.world.playable(x, z) ? 1 : 0); }
    // Every place a hunter can walk to from the landing, against the walls and all that stands in the courtyard.
    const W = g.world, K = 0.5, N = 160;
    const free = (x, z) => !W.resolve({ x, z }, 0.35);
    const seen = new Uint8Array(N * N); const todo = [[N / 2, N / 2]]; seen[N / 2 * N + N / 2] = 1;
    let far = 0, mouth = false, behind = 0;
    while (todo.length) {
      const [ix, iz] = todo.pop(); const x = o.landing.x + (ix - N / 2) * K, z = o.landing.z + (iz - N / 2) * K; const y = W.heightAt(x, z);
      const along = (x - o.gate.x) * s + (z - o.gate.z) * c, across = (x - o.gate.x) * c - (z - o.gate.z) * s;
      far = Math.max(far, along); if (Math.abs(across) < 1.5 && along > 0.2 && along < 1.4) mouth = true; if (along < -2) behind++;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= N || jz >= N || seen[jz * N + jx]) continue;
        const X = x + dx * K, Z = z + dz * K; if (!W.canStep(X, Z, y) || !free(X, Z)) continue;
        seen[jz * N + jx] = 1; todo.push([jx, jz]);
      }
    }
    const cleared = (W.gateCleared || []).filter((q) => q.gate === `${kind}-gate`).map((q) => +q.size.toFixed(1));
    return { free: free(o.landing.x, o.landing.z), walksOutTo: far, mouth, behind, cleared, at: [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(2)), gateY: g.world.heightAt(o.gate.x, o.gate.z), realm: g.world.realm, open: open.join(''), site: !!g.scene.getObjectByName(`${kind}-gate`) || !!g.world.root?.getObjectByName?.(`${kind}-gate`), dens: g.world.dens.map((d) => d.kind).length };
  }, kind);
  console.log(kind, 'courtyard', JSON.stringify(info));
  if (info.cleared.some((n) => n > 6)) problems.push(`${kind}: the gate took a piece of the keep out of the courtyard`);
  if (!info.free || !info.mouth || info.walksOutTo < 30) problems.push(`${kind}: the gate cannot be walked to from outside`);
  const cams = await page.evaluate(async (kind) => {
    const { THRONE_HALLS } = await import('/src/data/throneHalls.js'); const g = window.__game;
    const V = THRONE_HALLS.find((h) => h.kind === kind); const q = V.outer.gate; const y = g.world.heightAt(q.x, q.z);
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw); const P = (f, r, h) => [q.x + s * f + c * r, y + h, q.z + c * f - s * r];
    return { front: [P(15, 4, 5.5), P(0, 0, 3)], high: [P(30, -14, 26), P(2, 0, 1)], far: [P(34, 0, 9), P(0, 0, 5)], side: [P(5, 12, 5), P(0, 0, 3)] };
  }, kind);
  if (!process.env.NOYARD) for (const [n, [at, to]] of Object.entries(cams)) {
    const tri = await page.evaluate(([at, to]) => window.draw(at, to), [at, to]);
    await page.screenshot({ path: `${OUT}/${kind}-yard-${n}.jpg`, type: 'jpeg', quality: 82 });
    console.log(kind, n, tri.join(' tris '));
  }
  // Walk in through its mouth, as a hunter does.
  const inside = await page.evaluate(async (kind) => {
    const g = window.__game; const { THRONE_HALLS } = await import('/src/data/throneHalls.js');
    const V = THRONE_HALLS.find((h) => h.kind === kind); const q = V.outer.gate;
    window.run(2);
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw); const p = g.player;
    let n = 0;
    for (; n < 80 && g.world.realm !== 'cave'; n++) { p.pos.x -= s * 0.12; p.pos.z -= c * 0.12; window.run(0.05); }
    const t = performance.now(); window.run(1.5);
    return { steps: n, realm: g.world.realm, den: g.world.den?.kind, at: [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(1)), ms: Math.round(performance.now() - t), hint: document.querySelector('.hint, #hint')?.textContent || '', monsters: g.monsters.filter((m) => V.inside(m.x, m.z)).length, spots: null };
  }, kind);
  console.log(kind, 'entered', JSON.stringify(inside));
  if (inside.realm !== 'cave') { errors.push(`${kind}: could not walk in`); return; }
  const views = await page.evaluate(async (kind) => {
    const { THRONE_HALLS } = await import('/src/data/throneHalls.js'); const V = THRONE_HALLS.find((h) => h.kind === kind);
    const out = [];
    for (const h of V.halls) out.push([h.id, V.ox + h.x, V.oz + h.z + h.r - 3, h.crew]);
    return out;
  }, kind);
  for (const [id, x, z, crew] of views) {
    const tri = await page.evaluate(([x, z]) => { const g = window.__game; const p = g.player; p.pos.set(x, g.world.heightAt(x, z), z); window.run(0.6); return window.draw(); }, [x, z]);
    await page.screenshot({ path: `${OUT}/${kind}-in-${id}.jpg`, type: 'jpeg', quality: 82 });
    const wide = await page.evaluate(([x, z]) => window.draw([x + 1.5, 8, z + 2], [x, 3, z - 22]), [x, z]);
    await page.screenshot({ path: `${OUT}/${kind}-wide-${id}.jpg`, type: 'jpeg', quality: 82 });
    await page.evaluate(([x, z]) => { const g = window.__game; const p = g.player; p.pos.set(x + 5, g.world.heightAt(x + 5, z - 7), z - 7); window.run(0.8); window.draw(); }, [x, z]);
    await page.screenshot({ path: `${OUT}/${kind}-near-${id}.jpg`, type: 'jpeg', quality: 82 });
    // With its company down the ward lets go and the hunter can go on.
    const ward = crew ? await page.evaluate(async ([kind, crew]) => {
      const g = window.__game; const { THRONE_HALLS } = await import('/src/data/throneHalls.js'); const V = THRONE_HALLS.find((h) => h.kind === kind); const w = V.wards[crew - 1]; const p = g.player;
      const push = () => { p.pos.set(w.x, V.floor, w.z + 2); window.run(0.1); p.pos.z = w.z - 2; window.run(0.3); return +(w.z - p.pos.z).toFixed(1); };
      const held = push(); let n = 0;
      for (const m of [...g.monsters]) if (V.crew(crew).some((i) => Math.hypot(V.guards[i][1] - (m.home?.x ?? m.x), V.guards[i][2] - (m.home?.z ?? m.z)) < 0.6)) { m.hp = 0; m.die(); n++; }
      window.run(1); return { held, fell: n, of: V.crew(crew).length, through: push(), left: g.world.den.wards[crew - 1].left };
    }, [kind, crew]) : null;
    // Past the line is through: a knight of the next hall may already have knocked the hunter back a step.
    if (ward && (ward.held > 0 || ward.through <= 0)) problems.push(`${kind} ward ${crew}: ${JSON.stringify(ward)}`);
    console.log(kind, id, tri.join(' tris '), 'draws', wide.join(' '), JSON.stringify(ward));
  }
  const out = await page.evaluate(async () => {
    const g = window.__game; const den = g.world.den; const p = g.player;
    p.pos.set(den.gateX, den.heightAt(den.gateX, den.exitZ - 2.5), den.exitZ - 2.5); window.run(3);
    let n = 0; for (; n < 80 && g.world.realm === 'cave'; n++) { p.pos.z += 0.12; window.run(0.05); }
    window.run(0.5);
    return { steps: n, realm: g.world.realm, at: [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(1)) };
  });
  console.log(kind, 'left', JSON.stringify(out));
problems.push(...errors.map((e) => `${kind}: ${e}`));
}
const t0 = Date.now();
await Promise.all((process.env.ONLY || 'dawnthrone,hellthrone').split(',').map(check));
console.log(problems.length ? `PROBLEMS ${JSON.stringify(problems)}` : 'ok', 'total', Date.now() - t0);
await browser.close(); await vite.close(); process.exit(problems.length ? 1 : 0);
