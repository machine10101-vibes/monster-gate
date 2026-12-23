// node agent-logs/wood-chop/chop.mjs [outDir] [held]
// The woodcutting stroke in the real game, frame by frame beside a test trunk: from behind, front, side and above.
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


const r = await page.evaluate(async (held) => {
  const g = window.__game;
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  for (const el of document.querySelectorAll('#hud, .hud, #ui')) el.style.visibility = 'hidden';
  g.player.god = true; for (const m of g.monsters) m.dead = true;
  g.embedPaused = true;
  const p = g.player; const cam = g.camera;
  const stage = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: 0x3a4a38 })); floor.rotation.x = -Math.PI / 2;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 3, 14), new THREE.MeshLambertMaterial({ color: 0x8a6a44 })); trunk.position.set(0, 1.5, 1.42);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 4, -3);
  stage.add(floor, trunk, new THREE.HemisphereLight(0xffffff, 0x556070, 2.2), key);
  const TW = 260; const TH = 300; const US = [0, 0.12, 0.25, 0.4, 0.48, 0.53, 0.56, 0.7, 0.9];
  const views = [['behind', Math.PI, 0.7], ['front', 0.6, 0.5], ['side', Math.PI / 2, 0.4], ['top', Math.PI, 5]];
  const sheets = [];
  p.setHeld(held); p.showHeld(held); p.stow = null;
  p.state = 'gather'; p.stateT = 0; p.stateDur = 1e9; p.gatherReady = true;
  const base = p.pos.y;
  let shot = null;
  for (let s = 0; s < 3; s++) {
    const cv = document.createElement('canvas'); cv.width = US.length * TW; cv.height = views.length * TH; const ctx = cv.getContext('2d');
    let col = 0;
    for (let f = 0; f < 90; f++) {
      const u = f / 90;
      p.gAnim = { name: 'chop', u, dip: s % 2 };
      g.time += 1 / 60; p.stateT += 1 / 60; p.gatherReady = true; p.speed = 0; p.moveAmt = 0;
      p.tickSheath(1 / 60); p.tickStow(1 / 60); p.pose(1 / 60); p.syncObj();
      if (s === 0 || col >= US.length || u < US[col] - 1e-6) continue;
      const hidden = g.scene.children.filter((o) => o !== p.obj && !o.isLight && o.visible); hidden.forEach((o) => { o.visible = false; });
      stage.position.set(p.pos.x, base, p.pos.z); stage.rotation.y = p.yaw; g.scene.add(stage);
      const bg = g.scene.background; const fog = g.scene.fog; g.scene.background = new THREE.Color(0x222833); g.scene.fog = null;
      const c = g.renderer.domElement; const at = new THREE.Vector3(0, 1, 0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw).add(new THREE.Vector3(p.pos.x, base, p.pos.z));
      views.forEach(([, ang, up], row) => {
        const a = p.yaw + ang; const d = up > 2 ? 0.05 : 5;
        cam.position.set(at.x + Math.sin(a) * d, at.y + up, at.z + Math.cos(a) * d); cam.fov = 30; cam.aspect = c.width / c.height; cam.updateProjectionMatrix(); cam.lookAt(at); cam.updateMatrixWorld(true);
        g.renderer.render(g.scene, cam); const sw = c.width * 0.9; const sh = sw * TH / TW; ctx.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, col * TW, row * TH, TW, TH);
      });
      ctx.fillStyle = '#fff'; ctx.font = '13px monospace'; ctx.fillText(`u ${u.toFixed(2)}`, col * TW + 4, 14);
      g.scene.remove(stage); hidden.forEach((o) => { o.visible = true; }); g.scene.background = bg; g.scene.fog = fog; col++;
    }
    if (s) sheets.push(cv.toDataURL('image/jpeg', 0.86));
  }
  return sheets;
}, HELD);
r.forEach((png, i) => writeFileSync(`${OUT}/chop-${HELD}-swing${2 - i}.jpg`, Buffer.from(png.split(',')[1], 'base64')));
// ...and on trees as they stand in the world, over the hunter's shoulder and from the side.
const real = await page.evaluate(async (held) => {
  const g = window.__game; const p = g.player; const cam = g.camera;
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const THREE = await import(url);
  // The loop is held, so the world's own lighting is not kept up: the tree alone, on a lit floor.
  const lit = new THREE.Group(); const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0x3a4a38 })); floor.rotation.x = -Math.PI / 2;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 4, -3); lit.add(floor, new THREE.HemisphereLight(0xffffff, 0x556070, 2.2), key);
  g.scene.fog = null; g.scene.background = new THREE.Color(0x222833);
  const { chopStand } = await import('/src/systems/chopStand.js');
  const W = g.world; const nodes = [];
  for (const type of ['birch', 'oak', 'maple']) { const n = W.treeNodes.find((t) => t.type === type); if (n) nodes.push(['grove ' + type, n]); }
  const cv = document.createElement('canvas'); cv.width = nodes.length * 340; cv.height = 4 * 300; const ctx = cv.getContext('2d');
  const info = [];
  for (const [col, [name, n]] of nodes.entries()) {
    const go = chopStand(n); p.pos.set(go.x, W.heightAt(go.x, go.z), go.z); p.yaw = Math.atan2(n.x - n.standX, n.z - n.standZ);
    g.world.update?.(1 / 60, p.pos); p.setHeld(held); p.stow = null; p.state = 'gather'; p.stateT = 1;
    const at = new THREE.Vector3((p.pos.x + n.x) / 2, p.pos.y + 0.9, (p.pos.z + n.z) / 2);
    for (const o of [...g.scene.children]) if (o !== p.obj && !o.isLight) o.visible = false;
    lit.position.copy(p.pos); lit.visible = true; g.scene.add(lit); const tree = n.root.clone(true); tree.visible = true; g.scene.add(tree);
    info.push([name, +Math.hypot(n.x - go.x, n.z - go.z).toFixed(2)]);
    for (let s = 0; s < 2; s++) for (let f = 0; f < 90 && (s === 0 || f / 90 < 0.62); f++) {
      const u = f / 90; p.gAnim = { name: 'chop', u, dip: s }; g.time += 1 / 60; p.stateT += 1 / 60; p.gatherReady = true;
      p.tickSheath(1 / 60); p.tickStow(1 / 60); p.pose(1 / 60); p.syncObj();
      if (f !== 54) continue;
      [[Math.PI + (s ? -0.7 : 0.7), 1.3], [s ? 1.1 : -1.1, 0.5]].forEach(([ang, up], row) => {
        const a = p.yaw + ang; cam.position.set(at.x + Math.sin(a) * 3.6, at.y + up, at.z + Math.cos(a) * 3.6); cam.fov = 40; cam.updateProjectionMatrix(); cam.lookAt(at); cam.updateMatrixWorld(true);
        g.renderer.render(g.scene, cam); const c = g.renderer.domElement; const sw = Math.min(c.width, c.height * 340 / 300); ctx.drawImage(c, (c.width - sw) / 2, (c.height - sw * 300 / 340) / 2, sw, sw * 300 / 340, col * 340, (s * 2 + row) * 300, 340, 300);
      });
    }
    g.scene.remove(tree);
    ctx.fillStyle = '#fff'; ctx.font = '14px monospace'; ctx.fillText(name, col * 340 + 5, 15);
  }
  return { png: cv.toDataURL('image/jpeg', 0.86), info };
}, HELD);
writeFileSync(`${OUT}/chop-${HELD}-trees.jpg`, Buffer.from(real.png.split(',')[1], 'base64'));
console.log(JSON.stringify(real.info), 'errors', errs);
await browser.close();
await vite.close();
process.exit(0);
