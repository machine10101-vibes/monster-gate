import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { buildCave } from '../src/world/cave.js';
import { DEN_CARDS } from '../src/world/denCards.js';
import { CLEAR, INSTANCE_THEMES, buildInstanceLayer, lifePose, planInstance } from '../src/world/instanceLife.js';
import { DARKSYCLE_DEN, DARKSYCLE_NEST, darksycleFloorAt, darksycleGuardPosts } from '../src/data/darksycleDen.js';
import { TIDE_DEN, inGrandiosePool, onTideGround, tideGuardPosts } from '../src/data/tideDen.js';
import { createMonsters } from '../server/content.js';
import { denFloorStep } from '../server/world.js';

/** Just enough world for the Darksycle den to build in a test. */
function caveWorld() {
  const mat = new THREE.MeshBasicMaterial();
  const colliders = [];
  return {
    colliders,
    group: new THREE.Group(),
    mats: { terrain: mat, glow: mat, window: mat, solid: mat },
    models: { torchPurple: [], crystals: [[], [], []], rocks: [[], [], [], []], chest: [] },
    circle(x, z, r) {
      colliders.push({ x, z, r });
    },
  };
}

let built = null;
function darksycle() {
  if (built) return built;
  const world = caveWorld();
  const ctx = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {} };
  const had = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    built = { world, den: buildCave(world) };
  } finally {
    if (had === undefined) delete globalThis.document;
    else globalThis.document = had;
  }
  return built;
}

const nearCollider = (world, pad) => (x, z) => world.colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + pad);

/** The Drowned Grotto, as its data shapes it: the trail, landings and platform are its floor. */
const grotto = {
  kind: 'tide',
  origin: { x: TIDE_DEN.ox, z: TIDE_DEN.oz },
  w: TIDE_DEN.w,
  d: TIDE_DEN.d,
  walkable: onTideGround,
  heightAt: () => TIDE_DEN.floor,
  spawn: TIDE_DEN.spawn,
  gateX: TIDE_DEN.gate.x,
  exitZ: TIDE_DEN.gate.z,
  lairFloor: { x: TIDE_DEN.platform.x, z: TIDE_DEN.platform.z },
};

test('every instance has a theme: decor, a boss hoard where there is a boss, and moving air', () => {
  // Every den kind the client builds (kind: '...' in the den files), plus the charter boat (no kind).
  const kinds = new Set(['charter', 'darksycle']);
  const dir = new URL('../src/world/', import.meta.url);
  for (const f of readdirSync(dir).filter((f) => /Den\.js$|Dens\.js$|budgeNest\.js$|pirateCove\.js$|sunlessCourt\.js$/.test(f))) {
    for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/^\s+kind: '([a-z]+)',$/gm)) kinds.add(m[1]);
  }
  for (const m of readFileSync(new URL('../src/data/casindoraDens.js', import.meta.url), 'utf8').matchAll(/kind: '([a-z]+)'/g)) kinds.add(m[1]);
  for (const card of Object.values(DEN_CARDS)) if (card.kind) kinds.add(card.kind);
  kinds.add('falenstine');
  assert.ok(kinds.size >= 17, `found ${kinds.size} den kinds`);
  for (const k of kinds) {
    const t = INSTANCE_THEMES[k];
    assert.ok(t, `a theme for ${k}`);
    assert.ok(t.motes && t.motes.size > 0 && t.motes.size < 0.3, `${k}: air, sized in metres`);
  }
});

test('the Darksycle den: decor along the walls, a hoard by the nest, nothing on the arrival, the gate or the nest', () => {
  const { world, den } = darksycle();
  const theme = INSTANCE_THEMES.darksycle;
  const plan = planInstance(den, theme, nearCollider(world, 1));
  const by = (role) => plan.decor.filter((d) => d.role === role);
  assert.ok(by('wall').length >= 20, `wall pieces: ${by('wall').length}`);
  assert.ok(by('hoard').length >= 3, `hoard pieces: ${by('hoard').length}`);
  assert.ok(plan.air.length >= 200, `motes: ${plan.air.length}`);
  for (const d of plan.decor) {
    const at = `${d.role} ${d.key} at ${d.x.toFixed(1)},${d.z.toFixed(1)}`;
    assert.ok(den.contains(d.x, d.z), `${at} is in the den`);
    assert.ok(Math.hypot(d.x - den.spawn.x, d.z - den.spawn.z) >= CLEAR.spawn, `${at} clear of the arrival`);
    assert.ok(Math.hypot(d.x - den.gateX, d.z - den.exitZ) >= CLEAR.gate, `${at} clear of the gate`);
    assert.ok(Math.hypot(d.x - den.nest.x, d.z - den.nest.z) >= DARKSYCLE_DEN.nest.r + 1, `${at} off the nest`);
    assert.ok(!world.colliders.some((c) => Math.hypot(d.x - c.x, d.z - c.z) < c.r + 0.5), `${at} not inside a torch, crystal or rock`);
    assert.ok(Number.isFinite(d.y) && Math.abs(d.y - den.heightAt(d.x, d.z)) < 1.5, `${at} stands on the floor`);
    if (d.role === 'wall') {
      // Against the wall: some cell within a step of it is wall.
      const touching = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !den.walkable(d.x + dx, d.z + dz));
      assert.ok(touching, `${at} stands against the wall`);
    }
    if (d.role === 'clutter') assert.ok(Math.hypot(d.x - den.nest.x, d.z - den.nest.z) >= CLEAR.nest, `${at} off the dragon's floor`);
  }
  // The hoard is the dragon's: at the wall nearest the nest.
  for (const d of by('hoard')) assert.ok(Math.hypot(d.x - den.nest.x, d.z - den.nest.z) < 18, 'the hoard is by the nest');
  assert.ok(by('hoard').some((d) => d.key === 'coins'), 'gold in the hoard');
});

test('the plan is the same on every machine, and the layer adds no colliders', () => {
  const { world, den } = darksycle();
  const theme = INSTANCE_THEMES.darksycle;
  const a = planInstance(den, theme, nearCollider(world, 1));
  const b = planInstance(den, theme, nearCollider(world, 1));
  assert.deepEqual(a, b);
  const before = world.colliders.length;
  const { group, air } = buildInstanceLayer(world, den, theme, a);
  assert.equal(world.colliders.length, before, 'decor never blocks a hunter');
  let pieces = 0;
  group.traverse((o) => {
    if (o.isInstancedMesh) pieces += o.count;
  });
  assert.ok(pieces >= a.decor.length, 'every piece is drawn');
  assert.ok(air?.isPoints && air.geometry.attributes.position.count === a.air.length, 'the air is drawn');
});

test('the Drowned Grotto: decor at the water\'s edge of the trail, the platform left clear for Grandiose', () => {
  const plan = planInstance(grotto, INSTANCE_THEMES.tide);
  assert.ok(plan.decor.filter((d) => d.role === 'wall').length >= 20);
  const P = TIDE_DEN.platform;
  for (const d of plan.decor) {
    if (d.role === 'clutter') assert.ok(Math.hypot(d.x - P.x, d.z - P.z) >= CLEAR.nest, 'no clutter in the fight');
    if (d.role === 'wall') assert.ok(!onTideGround(d.x + 0.6, d.z) || !onTideGround(d.x - 0.6, d.z) || !onTideGround(d.x, d.z + 0.6) || !onTideGround(d.x, d.z - 0.6), 'at the water\'s edge');
  }
  const hoard = plan.decor.filter((d) => d.role === 'hoard');
  assert.ok(hoard.length >= 3, 'Grandiose keeps a hoard');
  for (const d of hoard) assert.ok(Math.hypot(d.x - P.x, d.z - P.z) <= P.r + 1.5, 'on the edge of his platform');
});

test('the Darksycle Den holds the dragon\'s brood on World 1: on the floor, off the nest, clear of the arrival and the props', () => {
  const { world, den } = darksycle();
  const posts = darksycleGuardPosts();
  assert.ok(posts.length >= 5);
  for (const [type, x, z] of posts) {
    assert.ok(['wraith', 'voidslime'].includes(type));
    assert.equal(darksycleFloorAt(x, z), DARKSYCLE_DEN.floor, `${type} at ${x},${z} stands on the cave floor`);
    assert.ok(den.walkable(x, z), 'the client agrees it is floor');
    assert.ok(Math.hypot(x - den.nest.x, z - den.nest.z) > DARKSYCLE_DEN.nest.r + 3, 'off the nest');
    assert.ok(Math.hypot(x - den.spawn.x, z - den.spawn.z) > 6, 'not on the arrival');
    assert.ok(!world.colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1), 'not in a torch or crystal');
  }
  const brood = createMonsters().filter((m) => m.id.startsWith('darkbrood_'));
  assert.equal(brood.length, posts.length);
  for (const m of brood) {
    assert.equal(m.zone, 'cave');
    assert.equal(m.y, DARKSYCLE_DEN.floor);
  }
});

test('the Drowned Grotto holds Shellscuttlers on its trail on World 1, never on Grandiose\'s platform', () => {
  const posts = tideGuardPosts();
  assert.ok(posts.length >= 6);
  const P = TIDE_DEN.platform;
  for (const [x, z] of posts) {
    assert.ok(onTideGround(x, z), `${x},${z} is on the trail`);
    assert.ok(Math.hypot(x - P.x, z - P.z) > P.r + 10, 'well short of the platform');
    assert.ok(!inGrandiosePool(x, z) || onTideGround(x, z));
    assert.ok(Math.hypot(x - TIDE_DEN.spawn.x, z - TIDE_DEN.spawn.z) > 12, 'not on the arrival');
  }
  const crabs = createMonsters().filter((m) => m.id.startsWith('tidescuttler_'));
  assert.equal(crabs.length, posts.length);
  for (const m of crabs) {
    assert.equal(m.type, 'shellscuttler');
    assert.equal(m.zone, 'cave');
    assert.equal(m.y, TIDE_DEN.floor);
  }
});

test('the server keeps both dens\' monsters on their floor: no step into the cave wall or the grotto\'s water', () => {
  const [, hx, hz] = darksycleGuardPosts()[0];
  assert.equal(denFloorStep('wraith', hx, hz, hx + 0.5, hz), DARKSYCLE_DEN.floor);
  assert.equal(denFloorStep('wraith', hx, hz, DARKSYCLE_DEN.ox + 1, hz), null, 'the west wall');
  assert.equal(denFloorStep('darksycledragon', DARKSYCLE_NEST.x, DARKSYCLE_NEST.z, DARKSYCLE_NEST.x + 0.5, DARKSYCLE_NEST.z + 0.5), DARKSYCLE_DEN.nest.h, 'the nest is raised');
  const [tx, tz] = tideGuardPosts()[1];
  assert.equal(denFloorStep('shellscuttler', tx, tz, tx + 0.3, tz), TIDE_DEN.floor);
  // Off the trail is open water.
  let water = null;
  for (let d = 1; d < 20 && !water; d += 0.5) if (!onTideGround(tx + d, tz)) water = tx + d;
  assert.equal(denFloorStep('shellscuttler', tx, tz, water, tz), null, 'into the water');
  assert.equal(denFloorStep('grandiose', TIDE_DEN.lair.x, TIDE_DEN.lair.z, TIDE_DEN.lair.x + 1, TIDE_DEN.lair.z), undefined, 'Grandiose swims');
  assert.equal(denFloorStep('lavabudgedragon', 1000, 900, 1001, 900), undefined, 'other dens are not checked here');
});

test('creatures: bats loop over the Darksycle floor, above the hunters, the same at the same world time everywhere', () => {
  const { world, den } = darksycle();
  const plan = planInstance(den, INSTANCE_THEMES.darksycle, nearCollider(world, 1));
  const bats = plan.life.filter((c) => c.kind === 'bat');
  assert.equal(bats.length, 14);
  for (const c of bats) {
    for (const t of [0, 1.3, 17.9, 600, 3599]) {
      const p = lifePose(c, t);
      assert.deepEqual(p, lifePose(c, t), 'one pose per moment');
      assert.ok(den.contains(p.x, p.z), `bat at ${p.x.toFixed(1)},${p.z.toFixed(1)} is in the den`);
      assert.ok(p.y >= den.heightAt(c.x, c.z) + 1.9, 'over the hunters\' heads');
      assert.ok(p.flap > 0 && p.flap <= 1);
    }
  }
  // They fly: a bat is somewhere else a second later.
  const c = bats[0];
  const a = lifePose(c, 10);
  const b = lifePose(c, 11);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.3);
});

test('creatures: jellyfish and fish keep to the grotto\'s water, never the trail', () => {
  const plan = planInstance(grotto, INSTANCE_THEMES.tide);
  const jellies = plan.life.filter((c) => c.kind === 'jelly');
  const fish = plan.life.filter((c) => c.kind === 'fish');
  assert.equal(jellies.length, 22);
  assert.equal(fish.length, 5);
  for (const c of [...jellies, ...fish]) {
    assert.equal(onTideGround(c.x, c.z), false, `${c.kind} at ${c.x},${c.z} is in water`);
    assert.ok(Math.abs(c.y - TIDE_DEN.water) < 0.3, 'at the surface');
  }
  // A leaping fish shows only for its leap.
  const f = fish[0];
  let shown = 0;
  for (let t = 0; t < f.period; t += 0.05) if (lifePose(f, t).show) shown++;
  assert.ok(shown > 0 && shown * 0.05 < 1.5, `in the air ${(shown * 0.05).toFixed(2)} s of every ${f.period.toFixed(1)} s`);
});

test('every boss floor gets a rune sigil where it is level, and the hoard a lamp', () => {
  const { world, den } = darksycle();
  const plan = planInstance(den, INSTANCE_THEMES.darksycle, nearCollider(world, 1));
  assert.ok(plan.sigil, 'the dragon\'s nest has its sigil');
  assert.equal(plan.sigil.x, den.nest.x);
  assert.ok(Math.abs(plan.sigil.y - DARKSYCLE_DEN.nest.h) < 0.1, 'on top of the raised nest');
  assert.ok(plan.glint, 'the hoard is lit');
  const hoard = plan.decor.filter((d) => d.role === 'hoard');
  assert.ok(hoard.some((d) => Math.hypot(d.x - plan.glint.x, d.z - plan.glint.z) < 4), 'the lamp hangs over the hoard');
  const grottoPlan = planInstance(grotto, INSTANCE_THEMES.tide);
  assert.ok(grottoPlan.sigil && grottoPlan.sigil.r < TIDE_DEN.platform.r, 'Grandiose\'s platform has its sigil, inside its edge');
  // The Casindora caves have no one lair: no sigil, no hoard.
  assert.equal(INSTANCE_THEMES.deeps.sigil, undefined);
  assert.equal(INSTANCE_THEMES.deeps.hoard, false);
});
