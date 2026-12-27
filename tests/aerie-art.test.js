import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSkyrend, buildStormfledgling, SKYREND_SCALE, STORMFLEDGLING_SCALE, WING } from '../src/entities/skyrendModel.js';
import * as skyrend from '../src/entities/skyrendAI.js';
import * as fledgling from '../src/entities/stormfledglingAI.js';
import { SKYREND_SKILLS } from '../src/data/skyrend.js';
import { SKYREND_DEN as V } from '../src/data/skyrendDen.js';
import { planSkyrendDen } from '../src/world/skyrendDen.js';

/** Counts what the model really draws: triangles and meshes (draw calls). */
function cost(model) {
  let tris = 0;
  let meshes = 0;
  model.root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += o.geometry.index.count / 3;
  });
  return { tris, meshes };
}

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

test('Skyrend builds within its triangle budget with every part its animation reads', () => {
  const a = buildSkyrend();
  const p = a.parts;
  for (const k of ['body', 'neck', 'mane', 'head', 'jaw', 'crest', 'crestTip', 'crestMat']) assert.ok(p[k], k);
  assert.equal(p.tail.length, 3);
  assert.equal(p.wings.length, 2);
  for (const w of p.wings) for (const k of ['a', 'b', 'c', 'wrist', 'tip']) assert.ok(w[k]?.isObject3D, `wing ${k}`);
  assert.deepEqual(p.wings.map((w) => w.side), [1, -1]);
  for (const legs of [p.fore, p.hind]) {
    assert.equal(legs.length, 2);
    for (const L of legs) assert.ok(L.u.isObject3D && L.l.isObject3D && Math.abs(L.side) === 1);
  }
  // The crest still has a material of its own, so it can be lit alone before a strike.
  assert.ok(p.crest.children.some((c) => c.isMesh && c.material === p.crestMat));
  assert.notEqual(p.crestMat, a.mat);
  assert.equal(SKYREND_SCALE, 2);
  assert.deepEqual(WING.shoulder, [13, 55, 14]);
  const c = cost(a);
  assert.equal(c.tris, a.tris);
  // Before the art pass: 125,316 triangles in 32 meshes. After round 1: 135,852 in 33. After round 2: 136,980 in 35
  // (the dark ends of the primaries became a part of each hand).
  assert.ok(c.tris < 141000, `${c.tris} triangles`);
  assert.ok(c.meshes <= 36, `${c.meshes} meshes`);
  // Those ends wear the crest's material, so they charge with it before a strike and while it rages; and they are
  // solid only (no second glow mesh).
  for (const w of p.wings) {
    const tips = w.c.children.filter((o) => o.isGroup && o.children.some((q) => q.isMesh));
    assert.equal(tips.length, 1);
    assert.deepEqual(tips[0].children.filter((q) => q.isMesh).map((q) => q.material === p.crestMat), [true]);
  }
  // Geometry is sculpted once and shared by every spawn.
  const b = buildSkyrend();
  const mesh = (m) => m.parts.head.children.find((o) => o.isMesh).geometry;
  assert.equal(mesh(a), mesh(b));
});

test('the Stormfledgling builds within its triangle budget with every part its animation reads', () => {
  const a = buildStormfledgling();
  const p = a.parts;
  for (const k of ['body', 'tail', 'head', 'jaw']) assert.ok(p[k].isObject3D, k);
  assert.deepEqual(p.wings.map((w) => w.side), [1, -1]);
  assert.equal(p.legs.length, 4);
  assert.equal(p.legs.filter((L) => L.fore).length, 2);
  for (const L of p.legs) assert.ok(L.g.isObject3D);
  assert.equal(STORMFLEDGLING_SCALE, 1.4);
  const c = cost(a);
  // Before the art pass: 11,848 triangles in 15 meshes. After round 1: 12,744 in 15. After round 2: 12,784 in 15.
  assert.ok(c.tris < 13400, `${c.tris} triangles`);
  assert.ok(c.meshes <= 15, `${c.meshes} meshes`);
});

test('both stay whole through every state: idle, walk, each windup and strike, enraged, death', () => {
  const skills = Object.keys(SKYREND_SKILLS);
  const states = ['idle', 'chase', ...skills.flatMap((k) => [`${k}wind`, k])];
  exercise('skyrend', buildSkyrend(), skyrend, states, SKYREND_SCALE);
  exercise('skyrend', buildSkyrend(), skyrend, states, SKYREND_SCALE, 0.3);
  exercise('stormfledgling', buildStormfledgling(), fledgling, ['idle', 'chase', 'peckwind', 'peck', 'gustwind', 'gust', 'sparkwind', 'spark'], STORMFLEDGLING_SCALE);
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
