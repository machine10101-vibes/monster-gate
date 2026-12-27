import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster } from '../src/entities/monsters.js';
import { GLOAMHOUND, GLOAMHOUND_SCALE, buildGloamhound } from '../src/entities/gloamhound.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

/** The Gloamhound's body (src/entities/gloamhoundForm.js) and how it moves (src/entities/gloamhound.js, src/entities/wolfRig.js). */
const DT = 1 / 60;
const V = () => new THREE.Vector3();
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
function hound(state = 'idle', fx = quiet()) {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false], onMonsterKilled() {},
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'gloamhound', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
// What it does when left alone goes by World 1's clock, so the clock here is the test's own, and goes on with the frames.
let clock = 1_700_000_000_000;
function run(m, secs, each = () => {}, speed = 0) {
  const real = Date.now;
  Date.now = () => clock;
  try {
    for (let s = 0; s < secs - 1e-6; s += DT) {
      clock += DT * 1000;
      m.t += DT;
      m.z += speed * DT;
      m.animate(DT, 9);
      m.obj.updateMatrixWorld(true);
      each(m);
    }
  } finally {
    Date.now = real;
  }
}
const at = (node, y = 0) => V().set(0, y, 0).applyMatrix4(node.matrixWorld);
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const box = (g) => new THREE.Box3().setFromObject(g, true);
const LINK = 3.9 * 0.05;
const tip = (m) => at(m.model.parts.chain[3], -LINK);

test('a hound of bone, bronze and fire, on four paws, and each with a fire of its own', () => {
  const [a, b] = [buildGloamhound(), buildGloamhound()];
  assert.ok(a.tris > 36000 && a.tris < 48000, `triangles ${a.tris}`);
  assert.notEqual(a.mat, b.mat, 'a hit flash on one must not light the others');
  assert.notEqual(a.flame, b.flame, 'nor one that dies put the others out');
  meshes(a.root).forEach((m, i) => {
    assert.equal(m.geometry, meshes(b.root)[i].geometry);
    assert.equal(m.userData.sharedGeo, true, 'Monster.dispose() must leave shared geometry alone');
  });
  const p = a.parts;
  // It burns in its ribs, its skull, its throat, its lantern and its tail.
  for (const o of [p.body, p.head, p.jaw, p.lamp, p.tail[2]]) assert.ok(o.children.some((m) => m.isMesh && m.material === a.flame));
  a.root.updateMatrixWorld(true);
  for (const L of a.walk.legs) {
    const sole = at(L.toes || L.foot).y - (L.toes ? L.ball : L.sole);
    assert.ok(Math.abs(sole) < 0.02, `pad ${sole.toFixed(3)} m off the ground`);
  }
  // As big as it was: its back about as high as a hunter's chest.
  const size = box(a.root).getSize(V()).multiplyScalar(GLOAMHOUND_SCALE);
  assert.ok(size.y > 1.8 && size.y < 2.7 && size.z > 3 && size.z < 4.4, `${size.toArray().map((n) => n.toFixed(2))} m`);
  // Deep in the chest and narrow in the waist.
  const deep = (o) => box(o.children.find((m) => m.isMesh)).getSize(V()).y;
  assert.ok(deep(p.body) > deep(p.loin) * 1.25, `${deep(p.body)} over ${deep(p.loin)}`);
});

test('three blows, the same for the windup and the strike: it pounces, bites, and cracks its chain', () => {
  assert.equal(strokesOf('gloamhound'), 3);
  assert.equal(GLOAMHOUND.ways.length, 3);
  const way = (n) => strokeOf({ type: 'gloamhound', serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = hound('chase');
    run(m, 0.6);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('gloamhound', 'windup', kind));
    const o = { paws: 0, all: 0, chain: 0, back: 9, jaw: 0, gape: 0 };
    const see = () => {
      const feet = m.model.walk.legs.map((L) => at(L.foot).y - L.sole);
      o.paws = Math.max(o.paws, Math.min(feet[0], feet[1]));
      o.all = Math.max(o.all, Math.min(...feet));
      o.gape = Math.max(o.gape, m.model.parts.jaw.rotation.x);
      const c = tip(m);
      o.chain = Math.max(o.chain, c.z - m.z);
      o.back = Math.min(o.back, c.z - m.z);
    };
    run(m, 0.55, see);
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.08, see);
    o.jaw = at(m.model.parts.jaw).z - m.z;
    return o;
  };
  const [pounce, bite, lash] = [blow(0), blow(1), blow(2)];
  assert.ok(pounce.paws > 0.5 && pounce.all > 0.12, `clean off the ground: ${pounce.paws}, ${pounce.all}`);
  assert.ok(bite.all < 0.1 && bite.gape > 0.6 && bite.jaw > 1.6, `its jaws wide, and out over its paws: ${bite.gape}, ${bite.jaw}`);
  assert.ok(lash.back < 0.2 && lash.chain > 2.1, `the end of its chain from ${lash.back} to ${lash.chain} m in front of it`);
  assert.ok(lash.chain > bite.chain + 0.5, 'which no other blow of its does');
});

test('its lantern hangs in front of its breast and its chain from its collar, whatever it does', () => {
  const m = hound('idle');
  const p = m.model.parts;
  const see = () => {
    // The links stay joined: every one a link's length from the last (it swells a little as it breathes).
    for (let i = 1; i < 4; i++) assert.ok(Math.abs(at(p.chain[i]).distanceTo(at(p.chain[i - 1])) - LINK * GLOAMHOUND_SCALE) < 0.01);
    const lamp = at(p.lamp, -0.25);
    assert.ok(lamp.y > 0.05 && tip(m).y > 0, `lamp ${lamp.y}, chain ${tip(m).y}`);
    const breast = V().set(0, -0.1, 0.22).applyMatrix4(p.body.matrixWorld);
    assert.ok(lamp.distanceTo(breast) > 0.3 * GLOAMHOUND_SCALE, `the lantern is in its breast: ${lamp.distanceTo(breast)}`);
  };
  const lean = () => Math.hypot(at(p.lamp).x - at(p.lamp, -0.25).x, at(p.lamp).z - at(p.lamp, -0.25).z);
  run(m, 1);
  let still = 9;
  run(m, 60, () => {
    see();
    still = Math.min(still, lean());
  });
  assert.ok(still < 0.01, `when it is still the lantern hangs straight down: ${still}`);
  m.applyServerAnimState('chase');
  let behind = 0;
  run(m, 2, () => {
    see();
    behind = Math.max(behind, at(p.chain[0]).z - tip(m).z);
  }, 5);
  assert.ok(behind > 0.12, `it streams as it runs: ${behind}`);
  // Set down somewhere else, it does not trail across the room.
  m.x += 30;
  run(m, 0.05);
  assert.ok(tip(m).distanceTo(at(p.chain[0])) < 1);
});

test('left alone it bays, lies down, scratches and shakes itself, and gets up again', () => {
  const kept = GLOAMHOUND.habits;
  const [bay, lie, scratch] = kept;
  const through = (h) => {
    GLOAMHOUND.habits = [[1, ...h.slice(1)]];
    const m = hound('idle');
    const s = { low: 9, nose: -9, foot: 0, end: 0 };
    run(m, 18, () => {
      s.low = Math.min(s.low, at(m.model.parts.rump).y);
      const [h0, j] = [at(m.model.parts.head), V().set(0, 0, 0.4).applyMatrix4(m.model.parts.jaw.matrixWorld)];
      s.nose = Math.max(s.nose, j.y - h0.y);
      s.foot = Math.max(s.foot, at(m.model.walk.legs[2].toes).y - at(m.model.walk.legs[3].toes).y);
    });
    s.end = at(m.model.parts.rump).y;
    return s;
  };
  try {
    const [b, l, c] = [through(bay), through(lie), through(scratch)];
    assert.ok(b.nose > 0.25, `its nose to the roof: ${b.nose}`);
    assert.ok(l.low < 0.85, `flat on the floor: ${l.low}`);
    assert.ok(c.foot > 0.35, `one hind foot up at its collar: ${c.foot}`);
  } finally {
    GLOAMHOUND.habits = kept;
  }
});

test('its fire flares as it strikes, and goes out as it dies', () => {
  const m = hound('chase');
  run(m, 1);
  const { flame, parts: p } = m.model;
  const was = flame.color.r;
  m.stateN++;
  m.applyServerAnimState('windup');
  run(m, 0.5);
  assert.ok(flame.color.r > was + 0.2, `${was} to ${flame.color.r}`);
  m.hp = 0;
  m.dead = true;
  m.t = 0;
  m.deadT = 0;
  let u = 0;
  run(m, 0, () => {});
  const o = m.obj;
  const dead = async () => (await import('../src/entities/gloamhound.js')).dead;
  return dead().then((fall) => {
    for (; u < 1; u += DT) fall(m, DT, { u, side: 1, bs: m.baseScale, dissolve: () => 0 });
    o.updateMatrixWorld(true);
    assert.ok(flame.color.r < 0.1, `still lit: ${flame.color.r}`);
    assert.ok(p.tail[2].scale.x < 0.15);
    const low = Math.min(...meshes(o).map((x) => box(x).min.y));
    assert.ok(low > -0.12 && low < 0.1, `it lies ${low.toFixed(2)} m from the floor`);
    assert.ok(at(p.lamp, -0.25).y < 0.45, 'and its lantern with it');
  });
});

test('nothing in it is thrown by dice', () => {
  for (const f of ['gloamhound', 'gloamhoundForm', 'barrowPaint', 'looseChain']) assert.doesNotMatch(readFileSync(new URL(`../src/entities/${f}.js`, import.meta.url), 'utf8'), /Math\.random|Date\.now|performance\.now/, f);
});
