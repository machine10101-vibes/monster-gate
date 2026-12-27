import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildGrimthresh, buildStrawling, buildCrow, buildBale, GRIMTHRESH_SCALE, STRAWLING_SCALE } from '../src/entities/grimthreshModel.js';
import { planGrimthreshDen } from '../src/world/grimthreshDen.js';
import { sheafDeck, sheafGround, sheafLoftDist } from '../src/world/sheafFloor.js';
import { buildLining, buildLoftFrame, buildOutriggers, sheafWallLines, sheafYard } from '../src/world/sheafWalls.js';
import { GRIMTHRESH_DEN as V } from '../src/data/grimthreshDen.js';
import { GRIMTHRESH_SKILLS } from '../src/data/grimthresh.js';
import { FAMILY_BY_TYPE } from '../src/entities/mobFamilies.js';

/**
 * The Last Sheaf's art pass: Grimthresh, his Strawlings, the crows and the thrown bale were re-sculpted and the den
 * re-dressed. These pin what the pass must not break: the parts the brains move, every pose staying finite, what
 * the models cost to draw, and the den's floor, loft and walls being whole and the same on every screen.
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
  // a perched crow 424 and a flying one 1,196. After round 1: 158,160 in 49, 8,798 in 7, 3,532, 424 and 1,196.
  // Round 2 (the hat pushed back, the face turned up, the wreath, ribbons and tithe cloth; the Strawling's hat and
  // eyes; the crows recoloured only) measures 159,842 in 49, 8,856 in 7, 3,532, 424 and 1,196: a little room on each.
  const boss = count(buildGrimthresh().root);
  assert.ok(boss.tris <= 165000, `Grimthresh draws ${boss.tris} triangles`);
  assert.ok(boss.meshes <= 52, `Grimthresh is ${boss.meshes} meshes`);
  const straw = count(buildStrawling().root);
  assert.ok(straw.tris <= STRAWLING_BUDGET, `a Strawling draws ${straw.tris} triangles`);
  assert.ok(straw.meshes <= 8, `a Strawling is ${straw.meshes} meshes`);
  assert.ok(count(buildBale()).tris <= 3700, 'the thrown bale');
  assert.ok(count(buildCrow(false).root).tris <= 450, 'a perched crow');
  assert.ok(count(buildCrow(true).root).tris <= 1260, 'a flying crow');
});
const STRAWLING_BUDGET = 9200;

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

/** The den's floor, loft and walls laid out bare, without a world to stand in. */
function shell() {
  const plan = planGrimthreshDen();
  const loft = sheafLoftDist(plan.open);
  const H = new Float32Array(V.w * V.d);
  for (let i = 0; i < H.length; i++) H[i] = plan.open[i] ? V.floor : V.floor + V.wall + ((i * 7) % 5) * 0.3;
  const deck = sheafDeck(H, loft);
  return { ...plan, loft, H, deck, ...sheafWallLines(plan.open) };
}

test('the floor is laid under every open cell, the loft over the walls beside the way and never over the floor', () => {
  const { open, loft, H, deck, corner } = shell();
  for (let i = 0; i < H.length; i++) {
    if (open[i]) assert.equal(loft[i], 0, `no loft over the open cell ${i}`);
    if (loft[i]) assert.ok(deck[i] >= H[i], `the deck is not below the wall at cell ${i}`);
  }
  assert.ok(loft.filter(Boolean).length > 1500);
  // With the corners left where the grid has them, every face covers whole cells.
  const plain = sheafGround(open, loft, deck, () => null);
  const seen = new Uint8Array(V.w * V.d);
  for (let q = 0; q < plain.idx.length; q += 6) {
    const at = [0, 1, 2].map((k) => plain.pos.slice(plain.idx[q + k] * 3, plain.idx[q + k] * 3 + 3));
    const kind = plain.lay[plain.idx[q] * 3];
    if (kind === 2) continue;
    const [lo, hi] = [Math.min, Math.max].map((end) => [0, 2].map((k) => end(...at.map((p) => p[k])) - (k ? V.oz : V.ox)));
    for (let z = lo[1]; z < hi[1]; z++) for (let x = lo[0]; x < hi[0]; x++) {
      const i = z * V.w + x;
      assert.equal(kind, open[i] ? 0 : 1, `cell ${i} is floor or loft`);
      if (kind) assert.ok(Math.abs(at[0][1] - deck[i]) < 0.1, `the deck's height at cell ${i}`);
      seen[i]++;
    }
  }
  for (let i = 0; i < seen.length; i++) assert.equal(seen[i], open[i] || loft[i] ? 1 : 0, `cell ${i} is covered once`);
  // Eased to the walls' line it is the same sheet, nowhere pulled more than a stride out of place or folded over.
  const eased = sheafGround(open, loft, deck, corner);
  assert.deepEqual(eased, sheafGround(open, loft, deck, corner));
  const square = sheafGround(open, loft, deck, (x, z) => corner(x, z) && [x, z]);
  assert.equal(eased.pos.length, square.pos.length);
  for (let k = 0; k < eased.pos.length; k++) assert.ok(Math.abs(eased.pos[k] - square.pos[k]) < 1, `corner ${k}`);
  for (let t = 0; t < eased.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => eased.idx[t + k] * 3);
    if (eased.lay[a] === 2) continue;
    const up = (eased.pos[b + 2] - eased.pos[a + 2]) * (eased.pos[c] - eased.pos[a]) - (eased.pos[b] - eased.pos[a]) * (eased.pos[c + 2] - eased.pos[a + 2]);
    assert.ok(up > -1e-3, `face ${t / 3} is not folded over`);
  }
});

test('the walls run in closed loops with the open ground on their left, and are built the same every time', () => {
  const { open, hall, loft, deck, loops } = shell();
  let edges = 0;
  for (let i = 0; i < open.length; i++) if (open[i]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [x, z] = [(i % V.w) + dx, Math.floor(i / V.w) + dz];
    if (x < 0 || z < 0 || x >= V.w || z >= V.d || !open[z * V.w + x]) edges++;
  }
  assert.equal(loops.reduce((n, l) => n + l.length, 0), edges, 'every edge of the open ground has its wall');
  for (const loop of loops) loop.forEach((e, k) => {
    assert.deepEqual(e.b, loop[(k + 1) % loop.length].a, 'one stretch ends where the next begins');
    assert.ok(open[e.cell] && (e.back < 0 || !open[e.back]));
  });
  const built = () => {
    const yard = sheafYard();
    buildLining(yard, { loops, high: (e) => (e.back < 0 ? 9 : deck[e.back]), grand: (e) => hall[e.cell] === 1 });
    buildLoftFrame(yard, { loft, deck });
    buildOutriggers(yard, { ground: open, loft, deck });
    return yard.finish([{ x: V.hall.x, y: V.floor + 3, z: V.hall.z, r: 9, k: 1 }]);
  };
  const [one, two] = [built(), built()];
  let tris = 0;
  one.forEach((g, k) => {
    tris += g.index.count / 3;
    for (const name of ['position', 'normal', 'color', 'aSkin', 'aRim', 'aGlow']) {
      const [a, b] = [g.attributes[name].array, two[k].attributes[name].array];
      assert.equal(a.length / g.attributes[name].itemSize, g.attributes.position.count, name);
      assert.ok(a.every(Number.isFinite), `${name} is finite`);
      assert.deepEqual(a, b, `${name} is the same each time`);
    }
  });
  assert.ok(tris > 20000 && tris < 90000, `the walls and loft draw ${tris} triangles`);
});

test('the den keeps its ground, its lights and its costs in hand', () => {
  const read = (name) => readFileSync(new URL(`../src/world/${name}.js`, import.meta.url), 'utf8');
  const src = read('grimthreshDen');
  // Nothing in the build is rolled on the spot, and nothing is fetched.
  for (const name of ['grimthreshDen', 'sheafFloor', 'sheafWalls', 'sheafProps', 'sheafKit']) assert.doesNotMatch(read(name), /Math\.random|TextureLoader|new THREE\.(Point|Spot|Directional)Light/);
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
