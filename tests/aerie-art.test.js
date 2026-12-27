import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as skyrend from '../src/entities/skyrend.js';
import * as fledgling from '../src/entities/stormfledgling.js';
import { SKYREND_SKILLS } from '../src/data/skyrend.js';
import { SKYREND_DEN as V } from '../src/data/skyrendDen.js';
import { planSkyrendDen } from '../src/world/skyrendDen.js';

/** Plays each state for a while through the game's own animation code and checks every matrix stays finite. */
function exercise(type, model, ai, states, scale, hp = 1) {
  const m = { type, model, obj: model.root, state: 'idle', hp, maxHp: 1, x: 0, y: 0, z: 0, yaw: 0, baseScale: scale, game: null, flash: 0, warn() {}, clearWarn() {} };
  for (const state of states) {
    m.state = state;
    for (let i = 0; i < 90; i++) {
      const r = ai.animate(m, 1 / 60, { t: 3 + i / 60, spd: state === 'chase' ? 3 * scale : 0, dist: 8, hk: 0, lookSm: 0.2, spawnS: 1, lat: 0, bank: 0 });
      assert.ok(Number.isFinite(r?.rootY ?? 0) && Number.isFinite(r?.rootX ?? 0), `${type} ${state}`);
    }
    model.root.updateMatrixWorld(true);
    model.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${type} ${state}`));
  }
  const ease = (v) => v * v * (3 - 2 * v);
  for (let u = 0; u < 2.6; u += 1 / 30) ai.dead(m, 1 / 30, { u, ease, side: 1, bs: scale, dissolve: () => 0 });
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${type} dead`));
}

const { buildSkyrend, SKYREND_SCALE } = skyrend;
test('both stay whole through every state: idle, walk, each windup and strike, enraged, death', () => {
  const skills = Object.keys(SKYREND_SKILLS);
  const states = ['idle', 'chase', ...skills.flatMap((k) => [`${k}wind`, k])];
  exercise('skyrend', buildSkyrend(), skyrend, states, SKYREND_SCALE);
  exercise('skyrend', buildSkyrend(), skyrend, states, SKYREND_SCALE, 0.3);
  exercise('stormfledgling', fledgling.buildStormfledgling(), fledgling, ['idle', 'chase', 'peckwind', 'peck', 'gustwind', 'gust', 'sparkwind', 'spark'], fledgling.STORMFLEDGLING_SCALE);
});

test('the art pass leaves the ground a hunter walks on alone, and nothing in it is random', () => {
  const { open, hall } = planSkyrendDen();
  // The same open cells as before the art pass.
  let n = 0;
  for (let i = 0; i < open.length; i++) n += open[i];
  assert.equal(n, 4540);
  const src = readFileSync(new URL('../src/world/skyrendDen.js', import.meta.url), 'utf8');
  const land = readFileSync(new URL('../src/world/skyrendLand.js', import.meta.url), 'utf8');
  const props = readFileSync(new URL('../src/world/skyrendProps.js', import.meta.url), 'utf8');
  for (const s of [src, land, props]) assert.doesNotMatch(s, /Math\.random/);
  // Where the cliff has fallen away, east and west of the arena, nothing a hunter could stand on is lost.
  const at = (x, z) => (z | 0) * V.w + (x | 0);
  for (const sd of [-1, 1]) {
    const x = V.hall.x - V.ox + sd * (V.hall.r - 3);
    assert.equal(open[at(x, V.hall.z - V.oz - 2)], 1);
    assert.equal(hall[at(x, V.hall.z - V.oz - 2)], 1);
  }
  assert.match(land, /mesh\(o, 'skyrend-chalk-strata'/);
  assert.match(src, /new THREE\.InstancedMesh/);
});

test('round 2: the aerie has its own storm light, painted ground and far lightning, all on World 1\'s clock', () => {
  const src = readFileSync(new URL('../src/world/skyrendDen.js', import.meta.url), 'utf8');
  // Its own light, handed to the sky each frame it is on screen (as the Drowned Fen does).
  assert.match(src, /game\.sky\.denMood = MOOD/);
  // The floor is drawn a finger above the height a hunter walks at and under every telegraph (0.1 above the ground).
  const land = readFileSync(new URL('../src/world/skyrendLand.js', import.meta.url), 'utf8');
  assert.match(land, /'skyrend-painted-ground'/);
  assert.match(readFileSync(new URL('../src/world/easedLand.js', import.meta.url), 'utf8'), /p\[1\] \+ 0\.02/);
  // Far lightning, the cloud sea and the feathers on the wind are functions of the shared clock, not of the frame.
  assert.match(src, /const Tw = worldSeconds\(\);/);
  assert.match(src, /const farSlot = Math\.floor\(Tw \/ 3\.7\);/);
  assert.match(src, /blowFeathers\(Tw\);/);
  assert.doesNotMatch(src, /uTime\.value \+= dt/);
  // The lightning only washes over high rock: the floor a fight is read on is left out of it.
  assert.match(land, /float high = smoothstep\(/);
  // No new real-time lights: the braziers are emissive voxels and entries in the den's torch-light list.
  assert.doesNotMatch(src, /new THREE\.(PointLight|SpotLight|DirectionalLight)/);
  // No pow() in the den's shaders but of a colour held to 0 and above (a negative base is a NaN on some drivers).
  assert.doesNotMatch(src, /(?<!Math\.)\bpow\(/);
  assert.deepEqual(land.match(/(?<!Math\.)\bpow\([^;]*/g), ['pow(clamp(c, 0.0, 1.0), vec3(2.2))']);
});

test('the spires, benches and niches of the aerie still stop a shot, however low the ground is drawn there', () => {
  const den = readFileSync(new URL('../src/world/skyrendDen.js', import.meta.url), 'utf8');
  assert.match(den, /if \(cd < V\.hall\.r\) solid = 14 \+ n \* 1\.5;/);
  assert.match(den, /coverH\.set\(i, solid\);/);
  assert.match(den, /heightAt: \(x, z\) => \{[^}]*return coverH\.get\(lz \* W \+ lx\) \?\? H\[lz \* W \+ lx\];/);
});

test('the aerie\'s skin: the floor lies where a hunter walks, no cliff leans into the way, and every piece is whole', async () => {
  const { buildAerieSkin, layOf, marksOf } = await import('../src/world/skyrendLand.js');
  const { open, hall } = planSkyrendDen();
  // A plain den: floor 2, rock 7.2.
  const H = Float32Array.from(open, (o) => (o ? V.floor : V.wall));
  const seen = Uint8Array.from(open, (o) => (o ? 2 : 1));
  const { floor, cliffs } = buildAerieSkin(H, seen, new Map(), null, null);
  assert.ok(floor.length && cliffs.length);
  for (const m of [...floor, ...cliffs]) for (const [name, a] of Object.entries(m.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), `${m.name} ${name}`);
  for (const m of floor) {
    const p = m.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k);
      assert.ok(Math.abs(y - V.floor - 0.02) < 1e-3 || y > V.wall - 0.1, `floor at ${y}`);
    }
  }
  // Up to a hunter's height the rock keeps within half a stride of its own cells.
  for (const m of cliffs) {
    const p = m.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) {
      if (p.getY(k) > V.floor + 2) continue;
      const [x, z] = [p.getX(k) - V.ox, p.getZ(k) - V.oz];
      let near = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const [cx, cz] = [Math.floor(x) + i, Math.floor(z) + j];
        if (cx < 0 || cz < 0 || cx >= V.w || cz >= V.d || !open[cz * V.w + cx]) near = Math.min(near, Math.hypot(Math.max(cx - x, 0, x - cx - 1), Math.max(cz - z, 0, z - cz - 1)));
      }
      assert.ok(near < 0.75, `rock ${near} into the way at ${x}, ${z}`);
    }
  }
  // Its two sheets: turf nowhere but where it is laid, a mark where it is asked for.
  const lay = layOf(open, hall, H, [[45, 40, 2, 1]]).image;
  assert.equal(lay.data.length, lay.width * lay.height * 4);
  assert.ok(lay.data[(40 * 4 * lay.width + 45 * 4) * 4 + 3] > 120, 'a puddle stands where it was put');
  const marks = marksOf(open, H, [{ kind: 'scorch', x: 45.5, z: 50.5, r: 1.5, strength: 0.5, seed: 1 }]).image;
  assert.ok(marks.data[(50 * 8 + 4) * marks.width * 4 + (45 * 8 + 4) * 4] > 120, 'a scorch lies where it was put');
});
