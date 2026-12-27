import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildVarkarnDen } from '../src/world/varkarnDen.js';
import { buildTitanFold } from '../src/world/titanFold.js';
import { buildEmberdeep } from '../src/world/emberdeep.js';
import { buildCasDen } from '../src/world/casindoraDens.js';
import { buildTideDen } from '../src/world/tideDen.js';
import { buildMorrowDen } from '../src/world/morrowgauntDen.js';
import { buildBellwardenDen } from '../src/world/bellwardenDen.js';
import { buildVolcanoDen } from '../src/world/volcanoDen.js';
import { buildBudgeNest } from '../src/world/budgeNest.js';
import { buildPine } from '../src/world/models.js';
import { archLine } from '../src/world/denSight.js';

/**
 * The rebuilt instances (the Ironhide Hollow, the Titan's Fold, the Emberdeep, the Drowned Grotto, the Antlered Barrow,
 * the Sunken Belfry, the Volcano Den and the Budge Nest) are dressed the first time a hunter goes in. Whatever is set out in them, a hunter must be able to
 * walk to everything there is to fight, the guards must have room to stand, and every screen must be shown the same den.
 */

const ctx = new Proxy({}, {
  get: (t, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : t[k] ?? (() => ({ addColorStop() {} }))),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };

/** The world's own pines, which grow on the Budge Nest's mountain too. */
const pines = [1, 2, 3, 4].map((k) => buildPine(k));
/** Casindora's dens are given the builder they share; the others make their own group. */
const make = (build, world) => ([buildTitanFold, buildEmberdeep].includes(build) ? build(world, buildCasDen) : build(world));

/** Just enough world for a den to be built and gone into: it keeps every collider set out. */
function enter(build) {
  const mat = new THREE.MeshBasicMaterial();
  const colliders = [];
  const world = { group: new THREE.Group(), mats: { terrain: mat, glow: mat, window: mat, solid: mat }, models: { pines }, circle(x, z, r) { colliders.push({ x, z, r }); } };
  const den = make(build, world);
  const before = den.group.children.length;
  den.prepare();
  return { den, colliders, before };
}

/** What a den draws and what it stops a hunter at, as one number: where every mesh and every copy of it stands, and its shape. */
function mark({ den, colliders }) {
  const sum = createHash('sha1');
  const put = (list) => sum.update(Float32Array.from(list, (v) => Math.round(v * 1000) / 1000));
  den.group.updateMatrixWorld(true);
  den.group.traverse((o) => {
    if (!o.geometry) return;
    put(o.matrixWorld.elements);
    for (const a of Object.values(o.geometry.attributes)) put(a.array);
    if (o.isInstancedMesh) put(o.instanceMatrix.array);
  });
  put(colliders.flatMap((c) => [c.x, c.z, c.r]));
  put(den.lights.flatMap((l) => [l.x, l.y, l.z, l.color]));
  return sum.digest('hex');
}

const HUNTER = 0.35;
/** Every half metre of floor a hunter can get to on foot from where they arrive, colliders and all. */
function walk({ den, colliders }) {
  const near = new Map();
  for (const c of colliders) {
    for (let x = Math.floor(c.x - c.r - 1); x <= c.x + c.r + 1; x++) for (let z = Math.floor(c.z - c.r - 1); z <= c.z + c.r + 1; z++) {
      const k = `${x},${z}`;
      if (!near.has(k)) near.set(k, []);
      near.get(k).push(c);
    }
  }
  const free = (x, z) => den.walkable(x, z) && !(near.get(`${Math.floor(x)},${Math.floor(z)}`) || []).some((c) => Math.hypot(x - c.x, z - c.z) < c.r + HUNTER);
  const seen = new Set();
  const queue = [];
  const step = (i, j) => {
    const k = `${i},${j}`;
    if (seen.has(k) || !free(i / 2, j / 2)) return;
    seen.add(k);
    queue.push([i, j]);
  };
  step(Math.round(den.spawn.x * 2), Math.round(den.spawn.z * 2));
  for (let n = 0; n < queue.length; n++) {
    const [i, j] = queue[n];
    step(i + 1, j);
    step(i - 1, j);
    step(i, j + 1);
    step(i, j - 1);
  }
  let floor = 0;
  for (let j = den.origin.z * 2; j < (den.origin.z + den.d) * 2; j++) for (let i = den.origin.x * 2; i < (den.origin.x + den.w) * 2; i++) if (free(i / 2, j / 2)) floor += 1;
  return { floor, reached: seen.size, at: (x, z) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen.has(`${Math.round(x * 2) + a},${Math.round(z * 2) + b}`))) };
}

for (const [name, build] of [['the Ironhide Hollow', buildVarkarnDen], ["the Titan's Fold", buildTitanFold], ['the Emberdeep', buildEmberdeep], ['the Drowned Grotto', buildTideDen], ['the Antlered Barrow', buildMorrowDen], ['the Sunken Belfry', buildBellwardenDen], ['the Volcano Den', buildVolcanoDen], ['the Budge Nest', buildBudgeNest]]) {
  const first = enter(build);
  const { den, colliders } = first;

  test(`${name} is dressed when a hunter goes in, and not before`, () => {
    assert.ok(first.before < 20, `${first.before} pieces stand before anyone has been in`);
    assert.ok(den.group.children.length > 60, `${den.group.children.length} pieces once a hunter goes in`);
    const drawn = [];
    den.group.traverse((o) => drawn.push(o.name));
    // (The floor and rock of the grotto and of the Budge Nest are one eased land with their markings drawn on it: tideLand.js, nestLand.js.)
    assert.ok(drawn.some((n) => n.startsWith(`${den.kind}-${{ tide: 'causeway', budge: 'ground' }[den.kind] ?? 'skin'}`)), 'its stone has its markings');
    assert.ok(drawn.some((n) => n.startsWith(`${den.kind}-prop-`)), 'and its props are set out');
  });

  test(`${name}: every guard, the boss and the way out can be walked to past all that stands in it`, () => {
    const on = walk(first);
    assert.ok(on.reached > on.floor * 0.98, `${on.reached} of ${on.floor} spots can be reached`);
    for (const p of den.posts) {
      // Grandiose lies in his pool: he comes to the platform, no hunter goes in to him.
      if (p.type === 'grandiose') continue;
      assert.ok(on.at(p.x, p.z), `${p.type} at ${p.x},${p.z} can be reached`);
      const gap = Math.min(...colliders.map((c) => Math.hypot(c.x - p.x, c.z - p.z) - c.r));
      assert.ok(gap > 0.6, `${p.type} at ${p.x},${p.z} has room to stand: ${gap.toFixed(2)} m`);
    }
    const boss = den.nest || den.lairFloor;
    assert.ok(on.at(boss.x, boss.z), 'where the boss is fought');
    assert.ok(on.at(den.gateX, den.exitZ - 1.2), 'the gate');
  });

  test(`${name} is the same on every screen`, () => {
    assert.equal(mark(first), mark(enter(build)));
  });

  if (!den.wards) continue;
  test(`${name}: each ward stands shut across its way, opens clear of it, and no post of it blocks the middle`, () => {
    assert.equal(den.wards.length, 3);
    for (const w of den.wards) {
      assert.ok(w.shut, 'shut until its crew is down');
      assert.ok(!colliders.some((c) => Math.hypot(c.x - w.x, c.z - w.z) < c.r + 1.6), 'the way through is clear');
      const stone = w.frame.getObjectByName('titanfold-rolled-stone');
      const fire = w.frame.getObjectByName('emberdeep-curtain');
      w.set(1, 0);
      if (stone) assert.ok(Math.abs(stone.position.x) < 0.01);
      if (fire) assert.ok(fire.visible);
      w.set(0, 0);
      // Rolled into the wall, its near edge past the last place a hunter can walk.
      if (stone) assert.ok(stone.position.x > w.half, `rolled ${stone.position.x.toFixed(1)} m aside`);
      if (fire) assert.ok(!fire.visible, 'and the fire is out');
      w.set(1, 0);
      assert.ok(stone || fire);
    }
  });
}

test('the arches of the sea and barrow dens and the volcano span the way: a leg at each side, the middle clear, and none between the camera and the hunter', () => {
  for (const [build, name] of [[buildTideDen, /^tide-dragon-arch$/], [buildMorrowDen, /^morrowgaunt-trilithon$/], [buildBellwardenDen, /^bellwarden-(keel|jaw)-arch$/], [buildVolcanoDen, /^volcano-(tube|rib)-arch$/]]) {
    const { den, colliders } = enter(build);
    den.group.visible = true;
    const arches = den.group.children.filter((o) => name.test(o.name));
    assert.ok(arches.length >= 2, `${den.name} has its arches`);
    let aside = 0;
    for (const g of arches) {
      const { x, z } = g.position;
      const way = [Math.sin(g.rotation.y), Math.cos(g.rotation.y)];
      for (const [lx, , lz] of archLine(g).slice(-2)) {
        assert.ok(Math.abs((lx - x) * way[0] + (lz - z) * way[1]) < 1e-6, 'its legs are across the way, not along it');
        assert.ok(!den.walkable(lx, lz) || colliders.some((c) => Math.hypot(c.x - lx, c.z - lz) < c.r + 0.9), `${den.name}: a leg at ${lx.toFixed(1)},${lz.toFixed(1)} stops a hunter`);
      }
      for (let k = -2; k <= 2; k += 0.5) {
        const [px, pz] = [x + way[0] * k, z + way[1] * k];
        assert.ok(den.walkable(px, pz) && !colliders.some((c) => Math.hypot(c.x - px, c.z - pz) < c.r + HUNTER), `${den.name}: the way under the arch at ${x.toFixed(0)},${z.toFixed(0)} is clear`);
      }
      // The follow camera stands south of the hunter and above. Just through the arch it is in the way; far short of it, not.
      if (Math.abs(way[1]) < 0.6) continue;
      const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 240);
      const seen = (south) => {
        const at = new THREE.Vector3(x, den.heightAt(x, z), z + south);
        camera.position.set(at.x, at.y + 14, at.z + 11);
        camera.lookAt(at);
        den.update(0.016, at, { camera, sky: {} });
        return g.visible;
      };
      assert.ok(seen(9), 'an arch ahead of the hunter is drawn');
      if (!seen(-3)) aside++;
      assert.ok(seen(9), 'and is drawn again once it is clear of the view');
    }
    assert.ok(aside > 0, `${den.name}: an arch steps aside for the hunter who has come through it`);
  }
});

test('what the dens leave out of the drawing is always off the picture or past the end of the fog, and comes back when looked at', () => {
  for (const build of [buildVarkarnDen, buildTitanFold, buildEmberdeep, buildTideDen, buildMorrowDen, buildBellwardenDen, buildVolcanoDen, buildBudgeNest]) {
    const { den } = enter(build);
    den.group.visible = true;
    const props = [];
    den.group.traverse((o) => {
      if (!o.isInstancedMesh || !/-prop-/.test(o.name)) return;
      o.geometry.computeBoundingSphere();
      const place = new THREE.Matrix4();
      props.push({ o, copies: Array.from({ length: o.count }, (_, k) => { o.getMatrixAt(k, place); return { key: Array.from(place.elements).join(), ball: o.geometry.boundingSphere.clone().applyMatrix4(place) }; }) });
    });
    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 240);
    const place = new THREE.Matrix4();
    const look = (x, z, back, up, turn) => {
      const at = new THREE.Vector3(x, den.heightAt(x, z), z);
      camera.position.set(at.x + Math.sin(turn) * back, at.y + up, at.z + Math.cos(turn) * back);
      camera.lookAt(at.x, at.y + 1.5, at.z);
      const sky = { hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), fog: new THREE.Fog(0xffffff) };
      den.update(0.016, at, { camera, sky });
      // The Budge Nest stands under the open sky, with the world's own weather and no fog of its own.
      return { far: sky.denMood?.far ?? Infinity, drawn: props.map(({ o }) => new Set(o.visible ? Array.from({ length: o.count }, (_, k) => { o.getMatrixAt(k, place); return Array.from(place.elements).join(); }) : [])) };
    };
    const nest = den.nest || den.lairFloor;
    let left = 0;
    let all = 0;
    // From the gate, looking down the den: over the shoulder, and at the free camera's full reach. Then turned about, and at the boss.
    for (const [x, z, back, up, turn] of [[den.spawn.x, den.spawn.z, 3, 2, 0], [den.spawn.x, den.spawn.z, 11, 14, 0], [den.spawn.x, den.spawn.z, 38, 12, 0], [den.spawn.x, den.spawn.z, 11, 14, 2.2], [nest.x, nest.z, 11, 14, 0.7]]) {
      const { far, drawn } = look(x, z, back, up, turn);
      camera.updateMatrixWorld();
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      props.forEach(({ o, copies }, i) => copies.forEach(({ key, ball }) => {
        all++;
        if (drawn[i].has(key)) return;
        left++;
        assert.ok(!frustum.intersectsSphere(ball) || ball.center.clone().sub(camera.position).dot(ahead) - ball.radius > far, `${den.name}: a copy of ${o.name} in plain sight is not drawn`);
      }));
    }
    assert.ok(left > all * 0.3, `${den.name}: ${left} of ${all} copies are left out`);
    const first = look(den.spawn.x, den.spawn.z, 11, 14, 0).drawn;
    look(nest.x, nest.z, 11, 14, 0.7);
    assert.deepEqual(look(den.spawn.x, den.spawn.z, 11, 14, 0).drawn, first, 'the same view draws the same copies again');
  }
});

test('the barrow and the drowned church lie on the same ground as the land outside, and the marble of the drowned church stays chequered', () => {
  // The game marks its terrain material: marked ground is drawn by the ground shader (src/engine/ground.js), which blends a
  // cell into the next. What must stay sharp, the church's black slabs beside its white, is laid by the den's own skin.
  const mat = new THREE.MeshBasicMaterial();
  mat.userData.ground = true;
  for (const build of [buildMorrowDen, buildBellwardenDen]) {
    const world = { group: new THREE.Group(), mats: { terrain: mat, glow: new THREE.MeshBasicMaterial(), window: new THREE.MeshBasicMaterial(), solid: new THREE.MeshBasicMaterial() }, models: {}, circle() {} };
    const den = make(build, world);
    den.prepare();
    let ground = 0;
    let skin = '';
    den.group.traverse((o) => {
      if (o.material?.name === 'ground') ground++;
      if (/-skin$/.test(o.name)) skin += o.material.fragmentShader;
    });
    assert.ok(ground > 0, `${den.name} has the land's own ground`);
    assert.ok(skin, `${den.name} has a skin of its own over it`);
    if (build === buildBellwardenDen) assert.match(skin, /mod\(slab\.x \+ slab\.y, 2\.0\)/, 'black slabs and white by turns');
  }
});

test("the grotto's causeway lies under every step a hunter can take, level with the floor the game knows, and faces up", () => {
  const { den } = enter(buildTideDen);
  const way = den.group.getObjectByName('tide-causeway').geometry;
  const P = way.attributes.position;
  const I = way.index;
  const cover = new Map();
  for (let k = 0; k < I.count; k += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => [P.getX(I.getX(k + q)), P.getY(I.getX(k + q)), P.getZ(I.getX(k + q))]);
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    assert.ok(up > -1e-6, `face ${k / 3} is not folded over`);
    for (const v of [a, b, c]) assert.ok(Math.abs(v[1] - den.heightAt(den.spawn.x, den.spawn.z)) < 0.06, 'level with the floor');
    const cell = `${Math.floor((a[0] + b[0] + c[0]) / 3)},${Math.floor((a[2] + b[2] + c[2]) / 3)}`;
    cover.set(cell, (cover.get(cell) ?? 0) + up / 2);
  }
  let stood = 0;
  for (let z = den.origin.z; z < den.origin.z + den.d; z++) for (let x = den.origin.x; x < den.origin.x + den.w; x++) {
    if (!den.walkable(x + 0.5, z + 0.5)) continue;
    stood++;
    assert.ok((cover.get(`${x},${z}`) ?? 0) > 0.97, `stone under ${x}, ${z}: ${cover.get(`${x},${z}`)}`);
  }
  assert.ok(stood > 800, `${stood} cells`);
});

test("the Budge Nest's ground lies under every step up the mountain, close to the height a hunter stands at, and faces up", () => {
  const { den } = enter(buildBudgeNest);
  const cover = new Map();
  den.group.traverse((o) => {
    if (!/^budge-ground/.test(o.name)) return;
    const P = o.geometry.attributes.position;
    const I = o.geometry.index;
    for (let k = 0; k < I.count; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => [P.getX(I.getX(k + q)), P.getY(I.getX(k + q)), P.getZ(I.getX(k + q))]);
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      assert.ok(up > -1e-6, `face ${k / 3} is not folded over`);
      const [x, z] = [(a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3];
      if ([a, b, c].some((v) => Math.abs(v[1] - den.heightAt(x, z)) > 0.35)) continue;
      const cell = `${Math.floor(x)},${Math.floor(z)}`;
      cover.set(cell, (cover.get(cell) ?? 0) + up / 2);
    }
  });
  let stood = 0;
  for (let z = den.origin.z; z < den.origin.z + den.d; z++) for (let x = den.origin.x; x < den.origin.x + den.w; x++) {
    if (!den.walkable(x + 0.5, z + 0.5)) continue;
    stood++;
    assert.ok((cover.get(`${x},${z}`) ?? 0) > 0.6, `ground under ${x}, ${z}: ${cover.get(`${x},${z}`)}`);
  }
  assert.ok(stood > 800, `${stood} cells`);
});
