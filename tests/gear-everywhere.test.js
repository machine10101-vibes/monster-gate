/** The new look of weapons and armour, in the places that used to draw something else: the ground, and small pictures. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GEAR, gearById } from '../src/data/catalog.js';
import { VoxelModel } from '../src/engine/voxel.js';
import { hollow, pieces } from '../src/entities/armorFit.js';
import { buildSubject, sharp } from '../src/ui/catalog.js';
import { GROUND_ARMOR_SIZE, groundArmorMesh } from '../src/world/groundItemModel.js';

const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const geometries = (o) => { const out = []; o.traverse((m) => { if (m.isMesh) out.push(m.geometry); }); return out; };

test('armour on the ground is the piece hunters wear, whatever it is worn on', () => {
  const slots = [...new Set(GEAR.filter((g) => g.type === 'armor').map((g) => g.slot))];
  assert.deepEqual(slots.filter((s) => !GROUND_ARMOR_SIZE[s]), ['mount'], 'every slot but the mount has a size on the ground');
  for (const slot of Object.keys(GROUND_ARMOR_SIZE)) {
    const gear = GEAR.find((g) => g.type === 'armor' && g.slot === slot);
    assert.ok(gear, `something is worn as ${slot}`);
    const mesh = groundArmorMesh(gear);
    const dims = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
    assert.ok(Math.abs(Math.max(dims.x, dims.y, dims.z) - GROUND_ARMOR_SIZE[slot]) < 0.02, `${gear.id} is drawn ${GROUND_ARMOR_SIZE[slot]} across`);
    let painted = 0;
    mesh.traverse((o) => { if (o.isMesh && o.material.look?.stack?.texture) painted++; });
    assert.ok(painted > 0, `${gear.id} is drawn from its painting, as it is when worn`);
  }
  assert.equal(groundArmorMesh(GEAR.find((g) => g.slot === 'mount')), null, 'a mount keeps its gem');
  assert.equal(groundArmorMesh(gearById('ironsword')), null);
  assert.equal(groundArmorMesh(null), null);
});

/** How far down (0 its top, 1 its foot) a line dropped into a piece gets, at a place `x`, `z` of the way across it. */
const drop = (mesh, x, z) => {
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  const from = new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, x), box.max.y + 1, THREE.MathUtils.lerp(box.min.z, box.max.z, z));
  const [hit] = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0)).intersectObject(mesh, true);
  return hit ? (box.max.y - hit.point.y) / (box.max.y - box.min.y) : 1;
};
const worn = (id) => buildSubject({ kind: 'armor', id }, false).spin;

test('nobody is in the armour on the ground', () => {
  // A boot and a legging are open at the top, and so is a cuirass at the neck.
  const deepest = (mesh) => {
    let most = 0;
    for (let x = 0.1; x < 0.45; x += 0.05) for (let z = 0.15; z < 0.6; z += 0.05) most = Math.max(most, Math.min(drop(mesh, x, z), 0.99) % 0.99);
    return most;
  };
  for (const id of ['steelboots', 'budgeboots']) assert.ok(deepest(groundArmorMesh(gearById(id))) > 0.6, `${id} is hollow`);
  assert.ok(drop(groundArmorMesh(gearById('steelchest')), 0.5, 0.5) > drop(worn('steelchest'), 0.5, 0.5) + 0.2, 'the neck of the cuirass is open');
  // Through the open face of a helm there is no face, but the back of the helm.
  const face = (mesh) => {
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const [hit] = new THREE.Raycaster(new THREE.Vector3((box.min.x + box.max.x) / 2, THREE.MathUtils.lerp(box.min.y, box.max.y, 0.2), box.max.z + 1), new THREE.Vector3(0, 0, -1)).intersectObject(mesh, true);
    return hit ? (box.max.z - hit.point.z) / (box.max.z - box.min.z) : 1;
  };
  assert.ok(face(groundArmorMesh(gearById('cowstriderhood'))) > face(worn('cowstriderhood')) + 0.3);
});

test('emptying a piece leaves the hunters and the pictures as they were', () => {
  for (const id of ['steelhelm', 'steelchest', 'steelarms', 'steellegs', 'steelboots']) {
    const shape = (o) => geometries(o).map((g) => Buffer.from(g.attributes.position.array.buffer).toString('base64')).join();
    const before = shape(worn(id));
    const empty = shape(buildSubject({ kind: 'armor', id, empty: true }, false).spin);
    assert.notEqual(empty, before, `${id} is not the same without the body`);
    assert.equal(shape(worn(id)), before, id);
  }
});

test('what only the body held together stays together without it', () => {
  // A limb (2) with a plate at each end (1): a dark sleeve is left between them, and nothing past them.
  const limb = (at) => {
    const R = new VoxelModel(12, 60, 12);
    R.box(2, 0, 2, 10, 60, 10, 0x806040);
    const plate = (i) => at(Math.floor(i / 12) % 60);
    for (let i = 0; i < R.data.length; i++) if (R.data[i] && plate(i)) R.data[i] = 0xa0a0a0;
    R.fit = { shows: (i) => (R.data[i] && plate(i) ? 1 : -1) };
    return R;
  };
  const R = limb((y) => (y >= 10 && y < 20) || (y >= 40 && y < 50));
  const was = R.data.slice();
  const arm = hollow(R, 'arm');
  assert.deepEqual(R.data, was, 'the worn part is left whole');
  const [one, ...more] = pieces(arm);
  assert.equal(more.length, 0);
  assert.deepEqual([one.lo, one.hi], [10, 49]);
  assert.equal(arm.get(5, 30, 2), 0x404040, 'the sleeve is dark');
  assert.ok(![...arm.data].includes(0x806040), 'and no skin is left');
  // A gap between two plates that lie close is padded on its own; a bare part gives nothing.
  assert.equal(pieces(hollow(limb((y) => y >= 10 && y < 30 && y % 6 < 3), 'head')).length, 1);
  assert.equal(pieces(hollow(limb(() => false), 'arm')).length, 0);
  // A lower jaw hangs from the helm by a strap on each side, and the rest of the chin is gone.
  const jaw = hollow(limb((y) => (y >= 10 && y < 12) || (y >= 25 && y < 50)), 'head');
  assert.equal(pieces(jaw).length, 1);
  let straps = 0;
  for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) if (jaw.get(x, 18, z)) straps++;
  assert.ok(straps > 0 && straps <= 8, `${straps} voxels of strap across`);
});

test('two of one piece on the ground share nothing that goes when one is picked up', () => {
  const gear = gearById('steelhelm');
  const a = groundArmorMesh(gear), b = groundArmorMesh(gear);
  assert.ok(geometries(a).every((g) => !geometries(b).includes(g)));
  const { texture } = (() => { let s; a.traverse((o) => { s ||= o.isMesh && o.material.look?.stack; }); return s; })();
  let gone = 0;
  texture.addEventListener('dispose', () => gone++);
  geometries(a).forEach((g) => g.dispose());
  assert.equal(gone, 0, 'the other one still has its painting');
  geometries(b).forEach((g) => g.dispose());
  assert.equal(gone, 0, 'and so has the one kept for next time');
  // Ten other pieces later, it is let go.
  for (const g of GEAR.filter((x) => x.slot === 'boots' && x.id !== gear.id).slice(0, 10)) groundArmorMesh(g);
  assert.equal(gone, 1, 'nothing reads the painting any more');
});

test('the game turns dropped armour from its gem into the piece, one at a time', () => {
  const main = src('../src/main.js');
  assert.match(main, /updatePickups\(dt\) \{\s*const P = this\.player\.pos;\s*this\.dressDrops\(\);/);
  assert.match(main, /worn = groundArmorMesh\(gearById\(k\.gearId\)\);/);
});

test('an item picture has a pixel for each of the screen\'s, and no more than it was drawn with', () => {
  const was = Object.getOwnPropertyDescriptor(globalThis, 'devicePixelRatio');
  const on = (ratio, px) => { Object.defineProperty(globalThis, 'devicePixelRatio', { value: ratio, configurable: true }); return sharp(px); };
  try {
    assert.equal(on(1, 96), 96);
    assert.equal(on(2, 64), 128);
    assert.equal(on(3, 40), 120);
    assert.equal(on(3, 96), 192, 'drawn at 192');
    assert.equal(on(1, 256), 256, 'never smaller than asked');
    assert.equal(on(undefined, 64), 64);
  } finally {
    if (was) Object.defineProperty(globalThis, 'devicePixelRatio', was); else delete globalThis.devicePixelRatio;
  }
  const css = src('../src/style.css');
  assert.match(css, /:where\(canvas\[data-px\]\) \{ width: var\(--px\); \}/, 'and the page is told its size');
  assert.doesNotMatch(css, /\.ex-pic canvas[^}]*pixelated/, 'the Exchange shows them smooth');
});

test('the turning view of a piece keeps its height in the scrolling card of a phone', () => {
  // It hides what overflows it, so in a column that is too short it would shrink to nothing.
  assert.match(src('../src/style.css'), /\n\.cf-view \{[^}]*flex: none;[^}]*aspect-ratio: 4 \/ 3;/);
  // And there it stands beside the words, so it does not push the Forge button out of the card.
  assert.match(src('../src/style.css'), /\.cf-forge \.cf-detail \{ position: static; display: grid;/);
});
