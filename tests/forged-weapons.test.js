import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VOXEL_GLOW } from '../src/engine/voxel.js';
import { GEAR } from '../src/data/catalog.js';
import { METALS } from '../src/data/metals.js';
import { buildWeaponVoxels, WEAPON_SIZE } from '../src/entities/weaponModels.js';
import { buildHeld } from '../src/entities/humanoid.js';
import { forge } from '../src/entities/forgeKit.js';
import { FORGED_METALS } from '../src/entities/forgedMetals.js';
import { FORGED_BEASTS } from '../src/entities/forgedBeasts.js';
import { FORGED_WILDS } from '../src/entities/forgedWilds.js';
import { FORGED_HAMMERS } from '../src/entities/forgedHammers.js';
import { FORGED_DAGGERS } from '../src/entities/forgedDaggers.js';
import { FORGED_RARES } from '../src/entities/forgedRares.js';

const TABLES = [FORGED_METALS, FORGED_BEASTS, FORGED_WILDS, FORGED_HAMMERS, FORGED_DAGGERS, FORGED_RARES];
const KINDS = TABLES.flatMap((t) => Object.keys(t));
const cache = new Map();
const model = (kind) => cache.get(kind) || cache.set(kind, buildWeaponVoxels(kind)).get(kind);

/** The outline seen from the flat, on a grid of `cell` metres from the grip. */
function outline(kind, cell = 0.02) {
  const { M, ox, oz, size } = model(kind);
  const seen = new Set();
  for (let i = 0; i < M.data.length; i++) {
    if (!M.data[i]) continue;
    const x = i % M.sx, z = Math.floor(i / (M.sx * M.sy));
    seen.add(`${Math.floor(((x - ox) * size) / cell)},${Math.floor(((z - oz) * size) / cell)}`);
  }
  return seen;
}
const overlap = (a, b) => { let both = 0; for (const k of a) if (b.has(k)) both++; return both / (a.size + b.size - both); };

test('every finely sculpted weapon belongs to one table and to a piece of gear', () => {
  assert.equal(new Set(KINDS).size, KINDS.length, 'no kind is sculpted twice');
  const held = new Set(GEAR.map((g) => g.held));
  for (const g of GEAR) if (g.item?.held) held.add(g.item.held);
  // The plain iron pieces a class starts with are not in the catalog under these names.
  const plain = new Set(['blade', 'bow', 'dual', 'spear', 'scythe']);
  for (const kind of KINDS) assert.ok(held.has(kind) || plain.has(kind), `${kind} is held by some gear`);
  for (const m of METALS) for (const t of ['sword', 'spear']) assert.ok(KINDS.includes(`${m.id}${t}`), `${m.id}${t}`);
});

test('the fine sculpts carry at least 1.8 voxels where the old ones had one, and are filled at the hand', () => {
  for (const kind of KINDS) {
    const { M, ox, oy, oz, size, fine } = model(kind);
    assert.equal(fine, true, kind);
    assert.ok(size <= WEAPON_SIZE / 1.8 + 1e-9 && size > WEAPON_SIZE / 4, `${kind} grain ${size}`);
    let solid = 0;
    for (let i = 0; i < M.data.length; i++) if (M.data[i]) solid++;
    assert.ok(solid > 4000, `${kind} is sculpted (${solid} voxels)`);
    assert.ok(ox > 0 && oy > 0 && oz > 0 && ox < M.sx && oy < M.sy && oz < M.sz, `${kind} has its grip inside it`);
    // Something to close the hand on, within a hair of the origin.
    let near = false;
    for (let z = -4; z <= 4 && !near; z++) for (let y = -4; y <= 4 && !near; y++) for (let x = -4; x <= 4 && !near; x++) near = !!M.data[M.idx(ox + x, oy + y, oz + z)];
    assert.ok(near, `${kind} has a grip in the hand`);
  }
});

test('no two metals share a sword or a spearhead', () => {
  for (const type of ['sword', 'spear']) {
    const drawn = METALS.map((m) => [m.id, outline(`${m.id}${type}`)]);
    for (let i = 0; i < drawn.length; i++) for (let j = i + 1; j < drawn.length; j++) {
      const same = overlap(drawn[i][1], drawn[j][1]);
      assert.ok(same < 0.92, `${drawn[i][0]} and ${drawn[j][0]} ${type}s share ${(same * 100).toFixed(0)}% of an outline`);
    }
  }
});

test('a fine sculpt is meshed with rounded normals, a shine on its metal, and no more triangles than the heaviest old weapon', () => {
  const box = new THREE.Box3(), size = new THREE.Vector3();
  for (const kind of ['ironsword', 'dragonitespear', 'velthscythe', 'varkhammer', 'yetidagger', 'morrowgauntscythe', 'quagmawspear', 'budgebow']) {
    const held = buildHeld(kind), v = model(kind);
    let triangles = 0, tilted = 0, shiny = 0;
    held.traverse((o) => {
      if (!o.isMesh || !o.geometry.index) return;
      triangles += o.geometry.index.count / 3;
      const { normal, shine } = o.geometry.attributes;
      if (!shine) return;
      for (let i = 0; i < normal.count; i++) {
        const l = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        assert.ok(Math.abs(l - 1) < 1e-4, `${kind} normals are unit length`);
        if (Math.max(Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))) < 0.99) tilted++;
        if (shine.getX(i) > 0.5) shiny++;
      }
      assert.equal(o.material.customProgramCacheKey(), 'gear', `${kind} takes the light as metal`);
    });
    assert.ok(tilted > 1000, `${kind} is shaded by its shape`);
    if (/iron|dragonite/.test(kind)) assert.ok(shiny > 1000, `${kind} is metal`);
    assert.ok(triangles > 5000 && triangles < 92000, `${kind} draws ${triangles} triangles`);
    // As large in the hand as the sculpt says, less its empty border.
    box.setFromObject(held).getSize(size);
    assert.ok(Math.abs(size.z - (v.M.sz - 2) * v.size) < 0.12, `${kind} is ${size.z.toFixed(2)} m long`);
  }
});

test('the kit drops loose specks when a sculpt must be whole, and keeps them when it may float', () => {
  const sculpt = (whole) => { const f = forge({ x: 6, y: 6, z: [-6, 20] }); f.lathe(-4, 8, 2, 0x808080); f.orb(0, 0, 15, 1.4, 1.4, 1.4, 0xff8800 | VOXEL_GLOW); return f.done({ whole }); };
  const count = (v) => v.M.data.reduce((n, c) => n + (c ? 1 : 0), 0);
  const all = sculpt(false), one = sculpt(true);
  assert.ok(count(all) > count(one) && count(one) > 100, `${count(all)} voxels, ${count(one)} joined to the grip`);
});
