import assert from 'node:assert/strict';
import { LEATHER_IDS } from '../src/data/leather.js';
import { plateIdFor } from '../src/data/plates.js';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { VoxelModel, VOXEL_GLOW } from '../src/engine/voxel.js';
import { DROPS, GEAR, MATERIALS, MONSTERS, SETS, gearById, barMetalFor } from '../src/data/catalog.js';
import { K_LAVA, VOLCANIC_SPECS, volcanicFeature } from '../src/world/volcanic.js';
import { buildVolcanumDragon } from '../src/entities/volcanum.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { buildProjectileMesh } from '../src/systems/skillfx.js';
import { buildShieldModel, buildWeaponVoxels } from '../src/entities/weaponModels.js';
import { buildHeld } from '../src/entities/humanoid.js';
import { painterFor } from '../src/entities/armorSets.js';

const HELD = ['volcsword', 'volcgreatsword', 'volcdual', 'volchammer', 'volcspear', 'volcscythe', 'volcstaff', 'volcwand', 'volcshortbow', 'volcbow', 'volccrossbow'];
const SET_IDS = ['volcanumset', 'volcanumleather', 'volcanumcloth'];

test('Volcanum is a level 300 boss with lava breath stats', () => {
  const cat = MONSTERS.find((m) => m.id === 'volcanum');
  assert.equal(cat.level, 300);
  assert.match(cat.habitat, /tile 13|Cinderfall/);
  assert.match(cat.desc, /lava/);
  assert.match(cat.desc, /knight/i);
  const st = MONSTER_STATS.volcanum;
  assert.equal(st.hp, 2400);
  assert.ok(st.dmg >= 12);
  assert.ok(st.hp > MONSTER_STATS.darksycledragon.hp * 5);
});

test('Volcanum drops forge a full weapon and armor set above dusk', () => {
  const ids = new Set(DROPS.volcanum.map((d) => d.id));
  for (const id of ids) assert.ok(MATERIALS[id], id);
  assert.ok(ids.has('hearthcore'));
  const gear = GEAR.filter((g) => g.monster === 'volcanum');
  assert.ok(gear.length >= 20, `expected a full set, got ${gear.length}`);
  for (const g of gear) {
    assert.ok(g.recipe, g.id);
    const metal = barMetalFor(g.reqSmith);
    const bought = g.light ? [plateIdFor(metal.id), ...LEATHER_IDS] : [metal.barId];
    for (const part of Object.keys(g.recipe)) assert.ok(ids.has(part) || bought.includes(part) || (g.tailored && part.endsWith('_cloth')), `${g.id} uses ${part}`);
  }
  for (const id of HELD) {
    const g = gearById(id);
    assert.equal(g.item.held, id);
    assert.ok(g.item.dmg > 20, id);
  }
  const great = gearById('volcgreatsword');
  const dusk = gearById('darkgreatsword');
  assert.ok(great.item.dmg > dusk.item.dmg);
  assert.ok(great.reqLevel >= 48);
  const chest = gearById('volcchest');
  assert.ok(chest.def > gearById('darkchest').def);
  for (const id of SET_IDS) assert.ok(SETS.find((s) => s.id === id), id);
});

test('Volcanum’s Greatsword has no detached spire tips and stays within its original triangle count', () => {
  const { M, ox, oy, oz } = buildWeaponVoxels('volcgreatsword');
  // The sculpt is padded with one empty cell on every side, so neighbours cannot wrap across rows.
  const offsets = [1, -1, M.sx, -M.sx, M.sx * M.sy, -M.sx * M.sy];
  const connected = new Set([M.idx(ox, oy, oz)]);
  for (const i of connected) {
    for (const step of offsets) if (M.data[i + step]) connected.add(i + step);
  }
  assert.equal(connected.size, M.count(), 'all cells connect to the grip');

  const parts = buildHeld('volcgreatsword').children;
  assert.equal(parts.length, 2, 'obsidian and lava');
  const triangles = parts.reduce((sum, part) => sum + part.geometry.index.count / 3, 0);
  assert.ok(triangles <= 68278, `${triangles} triangles exceed the original HD mesh`);
});

test('the hearth core and split lava flow are visible on both faces of the greatsword', () => {
  const { M, ox, oz } = buildWeaponVoxels('volcgreatsword');
  for (const side of [-1, 1]) {
    const lit = (x, z) => {
      for (let y = side > 0 ? M.sy - 1 : 0; y >= 0 && y < M.sy; y -= side) {
        const cell = M.data[M.idx(x + ox, y, z + oz)];
        if (cell) return !!(cell & (1 << 25));
      }
      return false;
    };
    assert.ok(lit(0, 15), 'exposed hearth core');
    assert.ok(lit(-5, 64) && !lit(0, 64) && lit(4, 64), 'lava on both sides of the obsidian shard');
  }
});

test('each Volcanum body piece is connected and can be worn alone', () => {
  for (const id of SET_IDS) {
    const p = painterFor(id);
    const helm = new VoxelModel(20, 24, 20), chest = new VoxelModel(26, 56, 18);
    const arms = new VoxelModel(14, 30, 14), legs = new VoxelModel(14, 30, 16), boots = new VoxelModel(14, 30, 16);
    p.paintHelm(helm, y => y + 1);
    p.paintChest(chest, y => y + 16);
    p.paintArm(arms, arms.set.bind(arms));
    p.paintLeg(legs.set.bind(legs), { legs: true, boots: false });
    p.paintLeg(boots.set.bind(boots), { legs: false, boots: true });
    for (const [slot, model] of Object.entries({ helm, chest, arms, legs, boots })) {
      const start = model.data.findIndex(Boolean);
      assert.ok(start >= 0, id + ' ' + slot);
      const seen = new Set([start]);
      for (const index of seen) {
        const x = index % model.sx, y = Math.floor(index / model.sx) % model.sy, z = Math.floor(index / (model.sx * model.sy));
        if (slot === 'boots') assert.ok(y < 12, id + ' boots cover the greaves');
        if (slot === 'legs') assert.ok(y >= 12, id + ' greaves cover the boots');
        for (const step of [-1, 1]) {
          if (model.has(x + step, y, z)) seen.add(model.idx(x + step, y, z));
          if (model.has(x, y + step, z)) seen.add(model.idx(x, y + step, z));
          if (model.has(x, y, z + step)) seen.add(model.idx(x, y, z + step));
        }
      }
      assert.equal(seen.size, model.count(), id + ' detached detail on ' + slot);
    }
    // Lit details must be visible on the outside, even after all the detail passes.
    const lit = (model, x, y) => {
      for (let z = model.sz - 1; z >= 0; z--) if (model.has(x, y, z)) return !!(model.get(x, y, z) & VOXEL_GLOW);
      return false;
    };
    assert.ok(lit(chest, 12, 16 + (id === 'volcanumset' ? 13 : 14)), id + ' chest');
    if (id === 'volcanumcloth') assert.ok(lit(helm, 9, 12), 'flame crown');
    else assert.ok(lit(helm, 7, 6) && lit(helm, 12, 6) && !lit(helm, 9, 6), id + ' twin lenses');
  }
});

test('Volcanum nests on the walkable south shoulder, not behind a lava wall', () => {
  const spec = VOLCANIC_SPECS.cinderfall;
  const L = spec.lair;
  assert.equal(L.cx, 58);
  assert.equal(L.cz, 72);
  const nest = volcanicFeature(3.6, L.cx, L.cz, spec);
  assert.equal(nest.kind, 0);
  assert.equal(nest.climb, true);
  assert.ok(nest.h > 8, `nest is still below the old wall (${nest.h})`);
  const south = volcanicFeature(3.6, 58, 90, spec);
  assert.notEqual(south?.kind, K_LAVA);
  const dress = readFileSync(new URL('../src/world/volcanic.js', import.meta.url), 'utf8');
  assert.doesNotMatch(dress, /lairFeature/);
});

test('the dragon, his lava, and his forged gear all build', () => {
  const dragon = buildVolcanumDragon();
  assert.ok(dragon.root);
  assert.ok(dragon.parts.head && dragon.parts.jaw && dragon.parts.wings.length === 2);
  assert.ok(dragon.parts.wingsOuter.length === 2 && dragon.parts.legs.length === 4 && dragon.parts.tail.length >= 4);
  const bolt = buildProjectileMesh({ kind: 'lavabolt' });
  assert.ok(bolt);
  for (const id of HELD) assert.ok(buildWeaponVoxels(id), id);
  for (const id of SET_IDS) assert.ok(painterFor(id), id);
  assert.ok(buildShieldModel('volcanumset'));
});

