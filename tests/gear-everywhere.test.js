/** The new look of weapons and armour, in the places that used to draw something else: the ground, and small pictures. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GEAR, gearById } from '../src/data/catalog.js';
import { sharp } from '../src/ui/catalog.js';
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
