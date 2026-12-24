/**
 * Contact sheets of the ten rare drops of the two throne instances (src/data/throneGear.js), on the same stage as the
 * models: every weapon alone from both sides and in the hand at rest and raised, both capes worn and alone (front,
 * side, back), the necklaces worn and laid out, the rings, the bag icons, and the ten relics beside them.
 *
 *   node agent-logs/throne-instances/gear.mjs <out-dir>          (ONLY=weapons|capes|trinkets|icons|relics)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { stage } from './stage.mjs';

const OUT = process.argv[2] || '/tmp/throne-gear';
mkdirSync(OUT, { recursive: true });
const { page, close } = await stage(['/src/entities/humanoid.js', '/src/entities/weaponModels.js', '/src/entities/ringModels.js', '/src/entities/relicModels.js', '/src/ui/icons.js', '/src/data/instanceRelics.js'], OUT, `only=${process.env.ONLY || ''}`);
// DENS=hollowmere,loomdeep: the relics of other instances instead.
if (process.env.DENS) await page.evaluate((d) => { window.DENS = d; }, process.env.DENS.split(','));
const sheets = await page.evaluate(() => {
  const { three: THREE } = window.KIT;
  const { buildHumanoid, buildHeld, meshGear } = window.KIT['/src/entities/humanoid.js'];
  const { buildNecklaceModel, buildCapeModel, gripRoll } = window.KIT['/src/entities/weaponModels.js'];
  const { buildRingModel } = window.KIT['/src/entities/ringModels.js'];
  const { buildRelicModel } = window.KIT['/src/entities/relicModels.js'];
  const { RELIC_GEAR } = window.KIT['/src/data/instanceRelics.js'];
  const { iconCanvas } = window.KIT['/src/ui/icons.js'];
  const ONLY = new URLSearchParams(location.search).get('only');
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x4a5468);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(2, 4, 3);
  scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, 1.4);
  back.position.set(-2, 3, -4);
  scene.add(back);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.02, 100);
  const box = new THREE.Box3(), ctr = new THREE.Vector3(), dim = new THREE.Vector3();
  const snap = (obj, w, h, ang = 0.4, up = 0.12, crop = null) => {
    scene.add(obj);
    obj.updateMatrixWorld(true);
    box.setFromObject(obj);
    if (crop) { const y0 = box.min.y, hh = box.max.y - y0; box.min.y = y0 + hh * crop[0]; box.max.y = y0 + hh * crop[1]; }
    box.getCenter(ctr);
    box.getSize(dim);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const wide = Math.max(0.001, Math.hypot(dim.x * Math.cos(ang), dim.z * Math.sin(ang)));
    const fov = (cam.fov * Math.PI) / 180;
    const dist = Math.max(dim.y / 2 / Math.tan(fov / 2), wide / 2 / Math.tan(fov / 2) / cam.aspect) * 1.14 + Math.min(dim.x, dim.z) * 0.5;
    cam.position.set(ctr.x + Math.sin(ang) * Math.cos(up) * dist, ctr.y + Math.sin(up) * dist, ctr.z + Math.cos(ang) * Math.cos(up) * dist);
    cam.lookAt(ctr);
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    scene.remove(obj);
    return canvas;
  };
  const sheet = (rows, w, h) => {
    const out = document.createElement('canvas');
    out.width = Math.max(...rows.map((r) => r.length)) * w;
    out.height = rows.length * h;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#4a5468';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.font = '13px sans-serif';
    rows.forEach((row, r) => row.forEach((cell, c) => {
      const [label, make, ...a] = cell;
      const o = make();
      if (o instanceof HTMLCanvasElement) { ctx.imageSmoothingEnabled = false; ctx.drawImage(o, c * w + 8, r * h + 24, w - 32, w - 32); }
      else ctx.drawImage(snap(o, w, h, ...a), c * w, r * h);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, c * w + 6, r * h + 16);
    }));
    return out.toDataURL('image/jpeg', 0.92);
  };
  const plate = (set) => Object.fromEntries(['helm', 'chest', 'arms', 'legs', 'boots'].map((s) => [s, set]));
  const hunter = (armor, held = null, strike = false) => () => {
    const h = buildHumanoid({ armor, hd: true, style: 'real', kit: 'warrior' });
    if (held) {
      h.heldSlot.add(buildHeld(held));
      h.heldSlot.rotation.z = gripRoll(held);
      if (strike) { h.armR.rotation.x = -2.3; h.elbowR.rotation.x = -0.5; h.heldSlot.rotation.x = -0.5; }
      else { h.armR.rotation.x = -0.55; h.armR.rotation.z = 0.12; h.elbowR.rotation.x = -0.75; h.heldSlot.rotation.x = -0.35; }
    }
    const g = new THREE.Group();
    g.add(h.root);
    return g;
  };
  const alone = (r, rot = null) => () => {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const m = meshGear(r, mat);
    if (r.M.hot) m.traverse((o) => { if (o.isMesh) o.material.toneMapped = false; });
    if (rot) m.rotation.set(...rot);
    const g = new THREE.Group();
    g.add(m);
    return g;
  };
  const weapon = (id) => () => { const g = new THREE.Group(); const w = buildHeld(id); w.rotation.x = -Math.PI / 2; g.add(w); return g; };
  const out = {};
  const want = (k) => !ONLY || ONLY.split(',').includes(k);
  if (want('weapons')) {
    const W = ['juggernautmaul', 'aurelionstaff', 'shadowkinggreatsword', 'malgrathdagger'];
    out.weapons = sheet([
      ...W.map((id) => [[id, weapon(id), 0], ['side', weapon(id), Math.PI / 2], ['close', weapon(id), 0.5, 0.1, id === 'malgrathdagger' ? [0.3, 1] : id === 'shadowkinggreatsword' ? [0.1, 0.5] : [0.62, 1]], ['held', hunter(plate(id.startsWith('jug') || id.startsWith('aur') ? 'holyset' : 'demonset'), id), 0.5], ['raised', hunter(plate('ironset'), id, true), -0.6]]),
    ], 420, 460);
  }
  if (want('capes')) {
    const C = [['dawnspiremantle', 'holyset'], ['shadowkingshroud', 'demonset']];
    out.capes = sheet(C.flatMap(([id, set]) => [
      [[id, alone(buildCapeModel(id)), Math.PI], ['front', alone(buildCapeModel(id)), 0], ['side', alone(buildCapeModel(id)), Math.PI / 2], ['worn', hunter({ ...plate(set), cape: id }), Math.PI], ['worn 3/4', hunter({ ...plate('ironset'), cape: id }), Math.PI - 0.7], ['worn front', hunter({ ...plate('ironset'), cape: id }), 0.4]],
    ]), 400, 520);
  }
  if (want('trinkets')) {
    const N = ['oathstar', 'eclipseheart'], R = ['juggernautring', 'shadowkingring'];
    out.trinkets = sheet([
      ...N.map((id) => [[id, alone(buildNecklaceModel(id)), 0], ['close', alone(buildNecklaceModel(id)), 0.3, 0.1, [0, 0.36]], ['worn', hunter({ neck: id }), 0.2, 0.05, [0.55, 0.85]], ['worn on plate', hunter({ ...plate('ironset'), neck: id }), 0.2, 0.05, [0.55, 0.85]]]),
      ...R.map((id) => [[id, alone(buildRingModel(id)), 0], ['3/4', alone(buildRingModel(id)), 0.6, 0.5], ['side', alone(buildRingModel(id)), Math.PI / 2], ['top', alone(buildRingModel(id)), 0.4, 1.2]]),
    ], 420, 420);
  }
  if (want('icons')) {
    const I = ['juggernautmaul', 'aurelionstaff', 'dawnspiremantle', 'oathstar', 'juggernautring', 'shadowkinggreatsword', 'shadowkingshroud', 'eclipseheart', 'shadowkingring', 'malgrathdagger'];
    out.icons = sheet([I.slice(0, 5), I.slice(5)].map((r) => r.map((id) => [id, () => iconCanvas(id, 160)])), 200, 200);
  }
  if (want('relics')) {
    const rows = (window.DENS || ['dawnthrone', 'hellthrone']).map((k) => RELIC_GEAR.filter((g) => g.instance === k));
    out.relics = sheet(rows.map((r) => r.map((g) => {
      const bow = g.wtype === 'longbow';
      return [g.name, g.slot === 'helm' ? hunter({ helm: g.id }) : alone(buildRelicModel(g.id), g.item && !bow ? [-Math.PI / 2, 0, 0] : null), g.slot === 'cape' ? Math.PI : bow ? Math.PI / 2 : 0.25, 0.08, g.slot === 'helm' ? [0.7, 1] : g.item && !bow ? [0.35, 1] : null];
    })), 400, 460);
  }
  return out;
});
for (const [k, v] of Object.entries(sheets)) { writeFileSync(`${OUT}/gear-${k}.jpg`, Buffer.from(v.split(',')[1], 'base64')); console.log(`${OUT}/gear-${k}.jpg`); }
await close();
