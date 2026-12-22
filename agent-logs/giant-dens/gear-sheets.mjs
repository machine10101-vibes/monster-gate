/**
 * Contact sheets of the gear of the Titan's Fold and the Emberdeep, built with the game's own builders on a plain
 * stage: the two armour sets worn on a hunter (with two older boss sets and an Orc Warrior beside them for the
 * quality bar), every weapon on its own from two sides, every weapon in the hand at rest and raised to strike, the
 * shields, necklaces, ring and cape, and the 16x16 icons.
 *
 *   node agent-logs/giant-dens/gear-sheets.mjs [out-dir] [tag]     (ONLY=armor|weapons|close for part of it)
 *
 * A full run also writes gear-armor-sheet-<tag>.jpg and gear-weapons-sheet-<tag>.jpg, the stacked sheets kept here
 * as gear-armor-v2.jpg and gear-weapons-v2.jpg.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/giant-dens/shots`;
const TAG = process.argv[3] || 'v2';
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 200);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/admin/?only=${process.env.ONLY || ''}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const sheets = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { buildHumanoid, buildHeld, meshGear } = await import('/src/entities/humanoid.js');
    const { buildShieldModel, buildNecklaceModel, buildCapeModel, gripRoll } = await import('/src/entities/weaponModels.js');
    const { buildRingModel } = await import('/src/entities/ringModels.js');
    const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
    const { toonMaterial } = await import('/src/engine/voxel.js').then((m) => (m.toonMaterial ? m : import('/src/engine/toon.js'))).catch(() => ({}));
    const { iconCanvas } = await import('/src/ui/icons.js');
    const ONLY = new URLSearchParams(location.search).get('only');
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x343c4e);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 100);
    const box = new THREE.Box3();
    const ctr = new THREE.Vector3();
    const dim = new THREE.Vector3();

    /** Render `obj` to fill a w x h tile, seen from yaw `ang` and pitch `up`; `crop` [y0, y1] keeps part of its height. */
    const snap = (obj, w, h, ang = 0.4, up = 0.12, crop = null) => {
      scene.add(obj);
      obj.updateMatrixWorld(true);
      box.setFromObject(obj);
      if (crop) { const y0 = box.min.y, hh = box.max.y - box.min.y; box.min.y = y0 + hh * crop[0]; box.max.y = y0 + hh * crop[1]; }
      box.getCenter(ctr);
      box.getSize(dim);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      const wide = Math.max(Math.hypot(dim.x, dim.z) * 0.86, dim.y * cam.aspect * 0.0 + 0.001);
      const fov = (cam.fov * Math.PI) / 180;
      const dist = Math.max(dim.y / 2 / Math.tan(fov / 2), wide / 2 / Math.tan(fov / 2) / cam.aspect) * 1.12 + 0.2;
      cam.position.set(ctr.x + Math.sin(ang) * Math.cos(up) * dist, ctr.y + Math.sin(up) * dist, ctr.z + Math.cos(ang) * Math.cos(up) * dist);
      cam.lookAt(ctr);
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      scene.remove(obj);
      return canvas;
    };
    const sheet = (rows, w, h) => {
      const cols = Math.max(...rows.map((r) => r.length));
      const out = document.createElement('canvas');
      out.width = cols * w;
      out.height = rows.length * h;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#343c4e';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.font = '13px sans-serif';
      rows.forEach((row, r) => row.forEach((cell, c) => {
        if (!cell) return;
        const [label, make, ...a] = cell;
        const o = make();
        if (o instanceof HTMLCanvasElement) { ctx.imageSmoothingEnabled = false; ctx.drawImage(o, c * w + 8, r * h + 28, a[0] || 96, a[0] || 96); }
        else ctx.drawImage(snap(o, w, h, ...a), c * w, r * h);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, c * w + 6, r * h + 16);
      }));
      return out.toDataURL('image/png');
    };

    const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
    const worn = (set, extra = {}) => Object.fromEntries([...SLOTS.map((s) => [s, set]), ...Object.entries(extra)]);
    const hunter = (armor, held = null, pose = null) => () => {
      const h = buildHumanoid({ armor, hd: true, style: 'real', kit: 'warrior' });
      if (held) {
        const g = buildHeld(held);
        h.heldSlot.add(g);
        h.heldSlot.rotation.z = gripRoll(held);
        if (pose === 'strike') { h.armR.rotation.x = -2.3; h.elbowR.rotation.x = -0.5; h.heldSlot.rotation.x = -0.5; }
        else { h.armR.rotation.x = -0.55; h.armR.rotation.z = 0.12; h.elbowR.rotation.x = -0.75; h.heldSlot.rotation.x = -0.35; }
      }
      if (pose === 'shield' && h.shieldG) { h.shieldG.visible = true; h.armL.rotation.x = -0.5; h.elbowL.rotation.x = -1.1; h.shieldG.rotation.x = Math.PI / 2 + 1.6; }
      const g = new THREE.Group();
      g.add(h.root);
      return g;
    };
    const gear = (r, rot = null, size) => () => {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      const m = meshGear(r, mat, size);
      const g = new THREE.Group();
      if (rot) m.rotation.set(...rot);
      g.add(m);
      return g;
    };
    const weapon = (id) => () => { const g = new THREE.Group(); const w = buildHeld(id); if (!/bow$/.test(id)) w.rotation.x = -Math.PI / 2; else w.rotation.y = Math.PI / 2; g.add(w); return g; };
    const monster = (type) => () => { const g = new THREE.Group(); g.add(MONSTER_BUILDERS[type]().root); return g; };
    const out = {};
    const W = 250, H = 400;
    if (!ONLY || ONLY === 'armor') {
      const row = (set, label, extra) => [
        [`${label} front`, hunter(worn(set)), 0, 0.08], [`${label} 3/4`, hunter(worn(set)), 0.7, 0.1], [`${label} side`, hunter(worn(set)), Math.PI / 2, 0.08],
        [`${label} back`, hunter(worn(set)), Math.PI - 0.5, 0.1], [`${label} + shield`, hunter(worn(set, { shield: extra.shield }), null, 'shield'), 0.5, 0.1],
        [`${label} + ${extra.note}`, hunter(worn(set, extra.more)), extra.ang, 0.1],
      ];
      out.armor = sheet([
        row('cyclopsset', 'Herdking Hide', { shield: 'cyclopsset', more: { cape: 'urgothmantle', neck: 'urgotheye' }, note: 'mantle', ang: Math.PI - 0.5 }),
        row('magmaset', 'Cindercrust Plate', { shield: 'magmaset', more: { neck: 'mountainheart', shield: 'skorrshield' }, note: 'heart', ang: 0.25 }),
      ], W, H);
    }
    if (!ONLY || ONLY === 'close') {
      const up = (set, label) => [
        [`${label} head+chest`, hunter(worn(set)), 0.25, 0.05, [0.55, 1]], [`${label} head 3/4`, hunter(worn(set)), 0.8, 0.1, [0.74, 1]], [`${label} shoulder`, hunter(worn(set)), 1.3, 0.25, [0.5, 0.95]],
        [`${label} back`, hunter(worn(set)), Math.PI - 0.4, 0.1, [0.5, 1]], [`${label} legs`, hunter(worn(set)), 0.35, 0.05, [0, 0.55]], [`${label} boots`, hunter(worn(set)), 0.7, 0.25, [0, 0.28]],
      ];
      out.close = sheet([
        up('cyclopsset', 'hide'), up('magmaset', 'plate'),
        [['sobekarset', hunter(worn('sobekarset')), 0.25, 0.05, [0.55, 1]], ['grimthreshset', hunter(worn('grimthreshset')), 0.25, 0.05, [0.55, 1]], ['orc warrior', monster('orcwarrior'), 0.25, 0.05, [0.5, 1]], ['sobekarset', hunter(worn('sobekarset')), 0.35, 0.05, [0, 0.55]], ['sobekarset', hunter(worn('sobekarset')), 0.5, 0.08], ['grimthreshset', hunter(worn('grimthreshset')), 0.5, 0.08]],
      ], 330, 360);
    }
    const CYC = ['cycsword', 'cycdagger', 'cychammer', 'cychammer_twohand', 'cycstaff', 'cycbow', 'urgothmaul', 'brakkscythe', 'mograstaff'];
    const MAG = ['magmasword', 'magmadagger', 'magmahammer', 'magmahammer_twohand', 'magmastaff', 'magmabow', 'kharzulmaul', 'asharawand'];
    if (!ONLY || ONLY === 'weapons') {
      const alone = (ids) => ids.flatMap((id) => [[id, weapon(id), 0.5, 0.1], ['', weapon(id), Math.PI / 2 + 0.5, 0.1]]);
      const WW = 150, WH = 430;
      out.weapons = sheet([alone(CYC), alone(MAG)], WW, WH);
      const held = (ids, set) => ids.flatMap((id) => [[id, hunter(worn(set), id), 0.9, 0.1], ['strike', hunter(worn(set), id, 'strike'), 1.2, 0.1]]);
      out.held = sheet([held(CYC, 'cyclopsset'), held(MAG, 'magmaset')], 170, 330);
      const flat = [-Math.PI / 2 + 0.0, 0, 0];
      out.pieces = sheet([[
        ['Hearthstone Slab', gear(buildShieldModel('cyclopsset'), [Math.PI / 2, 0, 0]), 0.35, 0.1], ['Calderawall', gear(buildShieldModel('magmaset'), [Math.PI / 2, 0, 0]), 0.35, 0.1], ['Furnace Door', gear(buildShieldModel('skorrshield'), [Math.PI / 2, 0, 0]), 0.35, 0.1],
        ['Eye of the Cyclops King', gear(buildNecklaceModel('urgotheye', false)), 0.3, 0.05], ['Heart of the Mountain', gear(buildNecklaceModel('mountainheart', false)), 0.3, 0.05], ['Caldera Signet', gear(buildRingModel('kharzulring')), 0.5, 0.2],
        ['King\'s Mantle', gear(buildCapeModel('urgothmantle')), Math.PI + 0.4, 0.05],
      ]], 300, 330);
      void flat;
      const ICONS = [...CYC, ...MAG, 'urgotheye', 'urgothmantle', 'mountainheart', 'kharzulring', 'skorrshield'];
      out.icons = sheet([ICONS.map((id) => [id.slice(0, 13), () => iconCanvas(id), 80])], 100, 130);
    }
    void toonMaterial;
    // The two sheets that are kept: everything stacked, scaled to `maxW` wide, as JPEG.
    const stack = async (names, maxW, q) => {
      const imgs = await Promise.all(names.filter((n) => out[n]).map((n) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = out[n]; })));
      if (!imgs.length) return null;
      const k = (i) => Math.min(1, maxW / i.width);
      const cv = document.createElement('canvas');
      cv.width = Math.max(...imgs.map((i) => Math.round(i.width * k(i))));
      cv.height = imgs.reduce((h, i) => h + Math.round(i.height * k(i)), 0);
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#343c4e';
      ctx.fillRect(0, 0, cv.width, cv.height);
      let y = 0;
      for (const i of imgs) { ctx.drawImage(i, 0, y, Math.round(i.width * k(i)), Math.round(i.height * k(i))); y += Math.round(i.height * k(i)); }
      return cv.toDataURL('image/jpeg', q);
    };
    if (!ONLY) {
      out['armor-sheet'] = await stack(['armor', 'close'], 1700, 0.7);
      out['weapons-sheet'] = await stack(['weapons', 'held', 'pieces', 'icons'], 2300, 0.72);
    }
    return out;
  });
  for (const [name, url] of Object.entries(sheets)) {
    const file = `${OUT}/gear-${name}-${TAG}.${url.startsWith('data:image/jpeg') ? 'jpg' : 'png'}`;
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file);
  }
} finally {
  await browser.close();
  await vite.close();
}
