// node agent-logs/wood-chop/wild-trees.mjs [outDir] [held]
// `right` and `left`: how deep the edge is in the tree on each cut, in metres (negative: short of it, -9: nothing there).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const OUT = process.argv[2] || `${ROOT}agent-logs/wood-chop`;
const HELD = process.argv[3] || 'ironhatchet';
const classId = 'warrior';
mkdirSync(OUT, { recursive: true });
const port = 4400 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 520, height: 600 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${port}/play/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.waitForTimeout(1500);
await page.evaluate((cls) => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Poser', look: { skin: 1, hair: 2, style: 0, tunic: 1, beard: false }, classId: cls });
  g.charSelect.hideForm?.();
  g.enterWorld(g.roster.chars[0]);
}, classId);
await page.waitForFunction(() => window.__game.started, null, { timeout: 120000 });
await page.waitForTimeout(4000);



// The world's trees by type: the smallest and the largest of each, both cuts, from the side and over the shoulder.
const COLS = 8;
const out = await page.evaluate(async ({ held, COLS }) => {
  const g = window.__game; const p = g.player; const cam = g.camera; const W = g.world;
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  const { chopStand } = await import('/src/systems/chopStand.js');
  for (const el of document.querySelectorAll('#hud, .hud, #ui')) el.style.visibility = 'hidden';
  p.god = true; for (const m of g.monsters) m.dead = true; g.embedPaused = true;
  const byType = {};
  for (const n of W.worldTrees.list) (byType[n.type] ||= []).push(n);
  const picks = [];
  for (const t of Object.keys(byType).sort()) {
    const l = byType[t].sort((a, b) => a.scale - b.scale);
    picks.push([t, l[0]]);
    if (l.length > 1 && l[l.length - 1].scale > l[0].scale * 1.1) picks.push([t, l[l.length - 1]]);
  }
  const lit = new THREE.Group(); const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x3a4a38 })); floor.rotation.x = -Math.PI / 2;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 4, -3); lit.add(floor, new THREE.HemisphereLight(0xffffff, 0x556070, 2.2), key);
  g.scene.fog = null; g.scene.background = new THREE.Color(0x222833);
  const lights = g.scene.children.filter((o) => o.isLight);
  for (const o of [...g.scene.children]) if (o !== p.obj && !o.isLight) o.visible = false;
  g.scene.add(lit);
  const TW = 270; const TH = 290; const sheets = []; const rows = []; let cv; let ctx;
  const save = () => { if (cv) sheets.push(cv.toDataURL('image/jpeg', 0.85)); };
  for (const [i, [type, n]] of picks.entries()) {
    const col = i % COLS;
    if (!col) { save(); cv = document.createElement('canvas'); cv.width = COLS * TW; cv.height = 4 * TH; ctx = cv.getContext('2d'); }
    const a0 = (i * 2.4) % 6.28; W.worldTrees.aim(n, n.x + Math.cos(a0) * 4, n.z + Math.sin(a0) * 4);
    const go = chopStand(n);
    p.pos.set(go.x, n.y, go.z); p.yaw = Math.atan2(n.x - go.x, n.z - go.z); p.setHeld(held); p.stow = null; p.state = 'gather'; p.stateT = 1;
    lit.position.copy(p.pos);
    const tree = new THREE.Group();
    for (const r of n.refs) { const m = new THREE.Mesh(r.bucket.geo || r.bucket.mesh.geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.matrixAutoUpdate = false; m.matrix.copy(r.bucket.matrices[r.index]); tree.add(m); }
    g.scene.add(tree); tree.updateMatrixWorld(true);
    const row = { type, scale: +n.scale.toFixed(2), stand: +Math.hypot(go.x - n.x, go.z - n.z).toFixed(2), trunk: +n.trunk.toFixed(2) };
    const at = new THREE.Vector3((p.pos.x + n.x) / 2, n.y + 0.95, (p.pos.z + n.z) / 2);
    for (let s = 0; s < 2; s++) for (let f = 0; f < 60 && (s === 0 || f / 60 < 0.72); f++) {
      p.gAnim = { name: 'chop', u: f / 60, dip: s }; g.time += 1 / 60; p.stateT += 1 / 60; p.gatherReady = true;
      p.tickSheath(1 / 60); p.tickStow(1 / 60); p.pose(1 / 60); p.syncObj();
      if (f !== 42) continue;
      p.obj.updateMatrixWorld(true);
      const slot = p.model.heldSlot; const z = slot.children[0].position.z;
      // How deep the edge is in the wood: from well outside, along the way the edge faces, to the first thing met. Bottom, middle and top of the bit.
      const deep = [0.7, 0.8, 0.9, 0.98].map((k) => {
        const bit = slot.localToWorld(new THREE.Vector3(0, 0.33, k + z)); const dir = new THREE.Vector3(0, 1, 0).transformDirection(slot.matrixWorld);
        const hit = new THREE.Raycaster(bit.clone().addScaledVector(dir, -0.33), dir, 0, 1.5).intersectObject(tree, true)[0];
        return hit ? 0.33 - hit.distance : -9;
      });
      row[s ? 'left' : 'right'] = +Math.max(...deep).toFixed(2);
      [[s ? 1.35 : -1.35, 0.25], [Math.PI + (s ? -0.6 : 0.6), 1.0]].forEach(([ang, up], v) => {
        const a = p.yaw + ang; cam.position.set(at.x + Math.sin(a) * 3.4, at.y + up, at.z + Math.cos(a) * 3.4); cam.fov = 38; cam.near = 0.1; cam.updateProjectionMatrix(); cam.lookAt(at); cam.updateMatrixWorld(true);
        g.renderer.render(g.scene, cam); const c = g.renderer.domElement; const sw = Math.min(c.width, c.height * TW / TH); const sh = sw * TH / TW; ctx.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, col * TW, (s * 2 + v) * TH, TW, TH);
      });
    }
    ctx.fillStyle = '#fff'; ctx.font = '14px monospace'; ctx.fillText(`${type} x${row.scale}`, col * TW + 5, 16);
    g.scene.remove(tree); rows.push(row);
  }
  save();
  return { sheets, rows };
}, { held: HELD, COLS });
out.sheets.forEach((png, i) => writeFileSync(`${OUT}/wild-trees-${i + 1}.jpg`, Buffer.from(png.split(',')[1], 'base64')));
console.table(out.rows);
console.log('errors', errs);
await browser.close();
await vite.close();
process.exit(0);
