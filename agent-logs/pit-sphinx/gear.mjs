/**
 * Close-up sheets of the gear of the Hellmaw and the Tomb of Riddles, built with the game's own builders on a plain
 * stage.
 *
 *   ONLY=<sheet,...> node agent-logs/pit-sphinx/gear.mjs [out-dir] [tag]
 *
 * Sheets: hell-alone, tomb-alone (every weapon, both flats and an edge), hell-held, tomb-held (at rest and raised),
 * hell-shields, tomb-shields, hell-armor, tomb-armor (each set from the front, side and back), hell-close, tomb-close, hell-hands, tomb-hands
 * (head, chest, legs), materials, icons, and relics (the bag pictures of IDS). All of them without ONLY.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/pit-sphinx/shots`;
const TAG = process.argv[3] || 'v1';
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), lap = (n) => process.env.LAPS && console.log(n, ((Date.now() - t0) / 1000).toFixed(1));
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
// Bundled first: a page that fetches the game's modules one at a time spends a minute and a half on it.
const { build } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const ENTRY = 'virtual:gear-sheets';
const built = await build({
  root: ROOT, configFile: false, logLevel: 'error', publicDir: false,
  plugins: [{
    name: 'gear-sheets', resolveId: (id) => (id === ENTRY ? `\0${ENTRY}` : null),
    load: (id) => (id === `\0${ENTRY}` ? `import * as THREE from 'three'; import * as H from '${ROOT}src/entities/humanoid.js'; import * as W from '${ROOT}src/entities/weaponModels.js'; import * as I from '${ROOT}src/ui/icons.js'; import * as M from '${ROOT}src/entities/gearModels.js'; window.GEAR = { THREE, ...H, ...W, ...I, ...M };` : null),
  }],
  build: { write: false, minify: false, target: 'esnext', assetsInlineLimit: 0, rollupOptions: { input: ENTRY, output: { format: 'iife', name: 'GearSheets' } } },
});
const code = [built].flat()[0].output.find((o) => o.type === 'chunk').code;
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  lap('browser');
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  await page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>gear</title>' }));
  await page.goto(`http://gear.test/?only=${process.env.ONLY || ''}&ids=${process.env.IDS || ''}`);
  await page.addScriptTag({ content: code });
  lap('page');
  const sheets = await page.evaluate(async () => {
    const { THREE, buildHumanoid, buildHeld, meshGear, buildShieldModel, gripRoll, iconCanvas, buildMaterialModel } = window.GEAR;
    const q = new URLSearchParams(location.search);
    const only = (q.get('only') || '').split(',').filter(Boolean), pick = (q.get('ids') || '').split(',').filter(Boolean);
    const want = (n) => !only.length || only.includes(n);
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x343c4e);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(20, 1, 0.05, 100);
    const box = new THREE.Box3(), ctr = new THREE.Vector3(), dim = new THREE.Vector3();
    /** Render `obj` to fill a w x h tile, seen from yaw `ang` and pitch `up`; `crop` [y0, y1] keeps part of its height. */
    const snap = (obj, w, h, ang = 0.4, up = 0.12, crop = null) => {
      scene.add(obj);
      obj.updateMatrixWorld(true);
      box.setFromObject(obj);
      if (crop) { const y0 = box.min.y, hh = box.max.y - box.min.y; box.min.y = y0 + hh * crop[0]; box.max.y = y0 + hh * crop[1]; }
      box.getCenter(ctr); box.getSize(dim);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      const wide = Math.abs(Math.cos(ang)) * dim.x + Math.abs(Math.sin(ang)) * dim.z, fov = (cam.fov * Math.PI) / 180;
      const dist = Math.max(dim.y / 2 / Math.tan(fov / 2), crop ? 0 : wide / 2 / Math.tan(fov / 2) / cam.aspect) * 1.06 + 0.1;
      cam.position.set(ctr.x + Math.sin(ang) * Math.cos(up) * dist, ctr.y + Math.sin(up) * dist, ctr.z + Math.cos(ang) * Math.cos(up) * dist);
      cam.lookAt(ctr); cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      scene.remove(obj);
      return canvas;
    };
    const sheet = (rows, w, h) => {
      const out = document.createElement('canvas');
      out.width = Math.max(...rows.map((r) => r.length)) * w; out.height = rows.length * h;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#343c4e'; ctx.fillRect(0, 0, out.width, out.height); ctx.font = '13px sans-serif';
      rows.forEach((row, r) => row.forEach((cell, c) => {
        if (!cell) return;
        const [label, make, ...a] = cell, o = make();
        if (o instanceof HTMLCanvasElement) { ctx.imageSmoothingEnabled = false; ctx.drawImage(o, c * w + 8, r * h + 24, a[0] || 96, a[0] || 96); }
        else ctx.drawImage(snap(o, w, h, ...a), c * w, r * h);
        ctx.fillStyle = '#fff'; ctx.fillText(label, c * w + 6, r * h + 14);
      }));
      return out.toDataURL('image/jpeg', 0.92);
    };
    const SLOTS = ['helm', 'chest', 'arms', 'legs', 'boots'];
    const worn = (set, extra = {}) => Object.fromEntries([...SLOTS.map((s) => [s, set]), ...Object.entries(extra)]);
    const hunter = (armor, held = null, pose = null) => () => {
      const h = buildHumanoid({ armor, hd: true, style: 'real', kit: 'warrior' });
      if (held) {
        h.heldSlot.add(buildHeld(held));
        h.heldSlot.rotation.z = gripRoll(held);
        if (pose === 'strike') { h.armR.rotation.x = -2.3; h.elbowR.rotation.x = -0.5; h.heldSlot.rotation.x = -0.5; }
        else { h.armR.rotation.x = -0.55; h.armR.rotation.z = 0.12; h.elbowR.rotation.x = -0.75; h.heldSlot.rotation.x = -0.35; }
      }
      if (pose === 'shield' && h.shieldG) { h.shieldG.visible = true; h.armL.rotation.x = -0.5; h.elbowL.rotation.x = -1.1; h.shieldG.rotation.x = Math.PI / 2 + 1.6; }
      const g = new THREE.Group(); g.add(h.root); return g;
    };
    const weapon = (id) => () => { const g = new THREE.Group(), w = buildHeld(id); w.rotation.x = -Math.PI / 2; if (/bow$/.test(id)) w.rotation.set(0, 0, 0); g.add(w); return g; };
    const shield = (id) => () => { const g = new THREE.Group(), m = meshGear(buildShieldModel(id), new THREE.MeshLambertMaterial({ vertexColors: true })); m.rotation.x = Math.PI / 2; g.add(m); return g; };
    const KINDS = {
      hell: { sets: ['hellset', 'hellleather', 'hellcloth'], ids: ['hellsword', 'hellhammer', 'hellhammer_twohand', 'hellstaff', 'hellbow', 'helldagger', 'malzagothgreatsword', 'malzagothmaul', 'malzagothbow', 'malzagothstaff', 'malzagothdagger'] },
      tomb: { sets: ['sphinxset', 'sphinxleather', 'sphinxcloth'], ids: ['sphinxsword', 'sphinxhammer', 'sphinxhammer_twohand', 'sphinxstaff', 'sphinxbow', 'sphinxdagger', 'ankharetgreatsword', 'ankharetmaul', 'ankharetbow', 'ankharetstaff', 'ankharetdagger'] },
    };
    const out = {}, P = Math.PI;
    for (const [n, k] of Object.entries(KINDS)) {
      const ids = pick.length ? k.ids.filter((i) => pick.includes(i)) : k.ids;
      if (want(`${n}-alone`)) {
        const cells = ids.flatMap((id) => (/bow$/.test(id) ? [[id, weapon(id), P / 2, 0.05], ['', weapon(id), P / 2 + 0.7, 0.1]] : [[id, weapon(id), 0, 0.04], ['', weapon(id), 0.8, 0.12]]));
        const half = Math.ceil(ids.length / 2) * 2;
        out[`${n}-alone`] = sheet(pick.length ? [cells] : [cells.slice(0, half), cells.slice(half)], pick.length ? 420 : 250, pick.length ? 900 : 640);
      }
      if (want(`${n}-held`)) out[`${n}-held`] = sheet([0, 1].map((r) => ids.slice(r * 6, r * 6 + 6).flatMap((id) => [[id, hunter(worn(k.sets[0]), id), 0.9, 0.1], ['strike', hunter(worn(k.sets[0]), id, 'strike'), 1.2, 0.1]])), 190, 360);
      if (want(`${n}-shields`)) out[`${n}-shields`] = sheet([[['front', shield(k.sets[0]), 0, 0.02], ['3/4', shield(k.sets[0]), 0.7, 0.2], ['back', shield(k.sets[0]), P, 0.05], ['on the arm', hunter(worn(k.sets[0], { shield: k.sets[0] }), null, 'shield'), 0.5, 0.1]]], 440, 560);
      if (want(`${n}-armor`)) out[`${n}-armor`] = sheet(k.sets.map((s) => [[`${s} front`, hunter(worn(s)), 0, 0.06], ['3/4', hunter(worn(s)), 0.7, 0.1], ['side', hunter(worn(s)), P / 2, 0.06], ['back', hunter(worn(s)), P - 0.4, 0.1]]), 360, 560);
      // The right hand on its own: outside, front, under the fist, palm.
      const hand = (set) => () => { const h = buildHumanoid({ armor: worn(set), hd: true, style: 'real', kit: 'warrior' }), g = new THREE.Group(); h.wristR.removeFromParent(); h.wristR.position.set(0, 0, 0); g.add(h.wristR); return g; };
      if (want(`${n}-hands`)) out[`${n}-hands`] = sheet(k.sets.map((s) => [[`${s} hand`, hand(s), P / 2, 0.1], ['front', hand(s), 0.5, 0.1], ['under', hand(s), 0.6, -1], ['palm', hand(s), -P / 2, -0.3]]), 300, 300);
      if (want(`${n}-close`)) out[`${n}-close`] = sheet(k.sets.map((s) => [[`${s} head`, hunter(worn(s)), 0.25, 0.05, [0.68, 1]], ['chest', hunter(worn(s)), 0.2, 0.05, [0.42, 0.8]], ['shoulder', hunter(worn(s)), 1.2, 0.2, [0.45, 0.9]], ['legs', hunter(worn(s)), 0.35, 0.08, [0, 0.52]]]), 430, 430);
    }
    if (want('materials')) out.materials = sheet([['hellhide', 'ravagerclaw', 'tyranthorn'], ['gravelinen', 'jackalfang', 'sunplume'], ['gianthide', 'urgothtusk', 'magmaheart']].map((r) => r.flatMap((id) => [0.5, 2.4].map((a) => [id, () => { const g = new THREE.Group(); g.add(buildMaterialModel(id)); return g; }, a, 0.2]))), 230, 260);
    if (want('relics')) out.relics = sheet(pick.reduce((r, id, i) => { (r[Math.floor(i / 6)] ||= []).push([id.slice(0, 22), () => iconCanvas(id), 190]); return r; }, []), 210, 226);
    if (want('icons')) out.icons = sheet(Object.values(KINDS).map((k) => k.ids.map((id) => [id.slice(0, 14), () => iconCanvas(id), 96])), 112, 130);
    return out;
  });
  lap('drawn');
  for (const [name, url] of Object.entries(sheets)) { const file = `${OUT}/gear-${name}-${TAG}.jpg`; writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file); }
} finally { await browser.close(); }
process.exit(0);
