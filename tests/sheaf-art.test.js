import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildGrimthresh, buildStrawling, buildCrow, buildBale, GRIMTHRESH_SCALE, STRAWLING_SCALE } from '../src/entities/grimthreshModel.js';
import { planGrimthreshDen, sheafFloorAt, sheafWallDist } from '../src/world/grimthreshDen.js';
import { GRIMTHRESH_DEN as V } from '../src/data/grimthreshDen.js';
import { GRIMTHRESH_SKILLS } from '../src/data/grimthresh.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';

/**
 * The Last Sheaf's art pass: Grimthresh, his Strawlings, the crows and the thrown bale were re-sculpted and the den
 * re-dressed. These pin what the pass must not break: the parts the brains move, every pose staying finite, what
 * the models cost to draw, and the den's painted floor being the same picture on every screen.
 */

const count = (root) => {
  let meshes = 0;
  let tris = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return { tris, meshes };
};

const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
const STUB = { fx: sink, vfx: sink, audio: sink, world: sink, shake() {}, player: null };

/** Runs a monster's brain through a state for `secs` and checks every matrix under it is finite. */
function poseAll(type, build, scale, states) {
  const model = build();
  const obj = new THREE.Group();
  obj.add(model.root);
  obj.scale.setScalar(scale);
  const m = { type, model, obj, state: 'idle', atk: null, hp: 1, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, baseScale: scale, game: STUB, warn() {}, clearWarn() {} };
  const fam = FAMILY_BY_TYPE.get(type);
  assert.ok(fam, `${type} has a brain`);
  for (const [state, secs, hp = 1] of states) {
    m.state = state;
    m.hp = hp;
    for (let t = 0; t < secs; t += 1 / 30) {
      const r = fam.animate(m, 1 / 30, { spd: state === 'chase' ? 3 : 0, t: 3 + t, hk: 0, lookSm: 0, spawnS: 1, dist: 5, lat: 0, bank: 0 });
      model.root.position.y = r?.rootY || 0;
      model.root.rotation.x = r?.rootX || 0;
    }
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      for (const v of o.matrixWorld.elements) assert.ok(Number.isFinite(v), `${type} ${state}: ${o.name || o.type} has a finite matrix`);
    });
  }
  return model;
}

test('Grimthresh: every part his brain moves is there, and every pose is finite', () => {
  const skills = Object.keys(GRIMTHRESH_SKILLS);
  const states = [['idle', 0.5], ['chase', 0.6], ['chase', 0.6, 0.3]];
  for (const k of skills) states.push([`${k}wind`, GRIMTHRESH_SKILLS[k].wind], [k, GRIMTHRESH_SKILLS[k].strike], ['recover', 0.3]);
  states.push(['stagger', 0.4], ['dead', 0.6]);
  const { parts } = poseAll('grimthresh', buildGrimthresh, GRIMTHRESH_SCALE, states);
  assert.equal(parts.wheel.length, 4, 'four crows wheel round him');
  for (const k of ['body', 'chest', 'fire', 'bale', 'head', 'hat', 'scythe', 'flail']) assert.ok(parts[k]?.isObject3D, `parts.${k}`);
  assert.equal(parts.coat.length, 3, 'three coat tails');
  assert.equal(parts.arms.length, 2);
  assert.equal(parts.legs.length, 2);
  for (const a of parts.arms) assert.ok(a.a.isObject3D && a.b.isObject3D && Math.abs(a.side) === 1, 'an arm has two joints and a side');
  for (const l of parts.legs) assert.ok(l.u.isObject3D && l.l.isObject3D && Math.abs(l.side) === 1, 'a leg has two joints and a side');
  assert.ok(parts.perched.length >= 2, 'crows ride on him');
  assert.equal(GRIMTHRESH_SCALE, 1.8);
});

test('Strawling: every part its brain moves is there, and every pose is finite', () => {
  const { parts } = poseAll('strawling', buildStrawling, STRAWLING_SCALE, [['idle', 0.5], ['chase', 0.6], ['slashwind', 0.4], ['slash', 0.2], ['throwwind', 0.5], ['throw', 0.2], ['recover', 0.3], ['stagger', 0.3], ['dead', 0.5]]);
  assert.ok(parts.body.isObject3D && parts.head.isObject3D);
  assert.equal(parts.arms.length, 2);
  assert.equal(parts.legs.length, 2);
  for (const p of [...parts.arms, ...parts.legs]) assert.ok(p.g.isObject3D && Math.abs(p.side) === 1);
  // The sharper head is carried by the head joint, so it nods and turns with it.
  let onHead = 0;
  parts.head.traverse((o) => { if (o.isMesh) onHead++; });
  assert.ok(onHead >= 1, 'the head has its own mesh');
  assert.equal(STRAWLING_SCALE, 0.95);
});

test('the models stay inside their drawing budgets', () => {
  // Before the art pass: Grimthresh 147,480 triangles in 45 meshes, a Strawling 6,584 in 7, the thrown bale 2,944,
  // a perched crow 424 and a flying one 1,196. The pass allows about a third more.
  const boss = count(buildGrimthresh().root);
  assert.ok(boss.tris <= 147480 * 1.2, `Grimthresh draws ${boss.tris} triangles`);
  assert.ok(boss.meshes <= 52, `Grimthresh is ${boss.meshes} meshes`);
  const straw = count(buildStrawling().root);
  assert.ok(straw.tris <= STRAWLING_BUDGET, `a Strawling draws ${straw.tris} triangles`);
  assert.ok(straw.meshes <= 8, `a Strawling is ${straw.meshes} meshes`);
  assert.ok(count(buildBale()).tris <= 2944 * 1.35, 'the thrown bale');
  assert.ok(count(buildCrow(false).root).tris <= 424 * 1.35, 'a perched crow');
  assert.ok(count(buildCrow(true).root).tris <= 1196 * 1.35, 'a flying crow');
});
const STRAWLING_BUDGET = Math.round(6584 * 1.35);

test('the models are the same every time they are built', () => {
  const sig = (root) => {
    let s = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 97) s = (s * 31 + Math.round(p[i] * 1000)) | 0;
    });
    return s;
  };
  assert.equal(sig(buildGrimthresh().root), sig(buildGrimthresh().root));
  assert.equal(sig(buildStrawling().root), sig(buildStrawling().root));
});

test('the laid floor is painted wherever the den is open, nowhere else, and the same every time', () => {
  const plan = planGrimthreshDen();
  const dist = sheafWallDist(plan.open);
  let painted = 0;
  for (let z = 0; z < V.d; z++)
    for (let x = 0; x < V.w; x++) {
      const c = sheafFloorAt(x + 0.37, z + 0.61, plan.open, plan.hall, dist);
      if (!plan.open[z * V.w + x]) {
        assert.equal(c, null, `no floor in the wall at ${x},${z}`);
        continue;
      }
      painted++;
      assert.ok(c.length === 3 && c.every((v) => Number.isFinite(v) && v >= 0 && v <= 255), `a colour at ${x},${z}`);
      assert.deepEqual(sheafFloorAt(x + 0.37, z + 0.61, plan.open, plan.hall, dist), c);
    }
  assert.ok(painted > 2000);
  assert.equal(sheafFloorAt(-1, 5, plan.open, plan.hall, dist), null);
});

test('the den keeps its ground, its lights and its costs in hand', () => {
  const src = readFileSync(new URL('../src/world/grimthreshDen.js', import.meta.url), 'utf8');
  // Nothing in the build is rolled on the spot, and nothing is fetched.
  assert.doesNotMatch(src, /Math\.random|TextureLoader|new THREE\.(Point|Spot|Directional)Light/);
  // The props are batched, not one mesh each.
  assert.match(src, /new THREE\.InstancedMesh\(/);
  // The art pass moved no collider: the same calls, in the same shapes, as before it.
  const circles = [...src.matchAll(/world\.circle\(([^;]*)\);/g)].map((m) => m[1].replace(/\s+/g, ' '));
  assert.deepEqual(circles, [
    'OX + lx + nx * sd * 5.2, OZ + lz + nz * sd * 5.2, 0.6',
    'wx, wz, 1.3',
    'x, z, 0.7',
    'OX + lx, OZ + lz, pr + 0.4',
    'x, z, 1.2',
    'V.altar.x + dx, V.altar.z - 0.5, 1.6',
    'gateX + lx, gateZ, 0.9',
    'p.x, p.z, 0.55',
    'p.x, p.z, 0.55',
    'p.x, p.z, 0.55',
    'bale.x, bale.z, 1.4',
    'stook.x, stook.z, 0.7',
    'crow.x, crow.z, 0.4',
  ]);
});
