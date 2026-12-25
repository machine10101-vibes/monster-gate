import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bendWing } from '../src/entities/dragonWing.js';

// Every dragon in the game, by how many wings it has and how many joints each wing has beyond the shoulder.
const DRAGONS = {
  budgedragon: [2, 2], lavabudgedragon: [2, 2], giantbudgedragon: [2, 2], darksycledragon: [2, 2], volcanum: [2, 2], grandiose: [8, 1],
};

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
const field = () => ({
  scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
  shake() {}, punch() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
  world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
  player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
});
/** Its wings as [shoulder, joints further out, side of the body]. */
const wingsOf = ({ parts }) => parts.wings.flat().map((shoulder, i) => ({ shoulder, joints: parts.wingJoints.flat(parts.wings[0] instanceof Array ? 1 : 0)[i], side: Math.sign(shoulder.position.x) }));
const stand = (type) => {
  const m = new Monster(field(), type, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0 });
  return m;
};
const run = (m, state, seconds, each = () => {}) => {
  m.state = state;
  for (let i = 0; i < seconds * 60; i++) {
    m.t += 1 / 60;
    m.animate(1 / 60, 30);
    each();
  }
};

for (const [type, [wings, joints]] of Object.entries(DRAGONS)) {
  test(`${type}: every wing has joints beyond the shoulder, one hung from the next, with wing on each`, () => {
    const list = wingsOf(MONSTER_BUILDERS[type]());
    assert.equal(list.length, wings);
    for (const w of list) {
      assert.equal(w.joints.length, joints);
      let up = w.shoulder;
      for (const g of w.joints) {
        assert.equal(g.parent, up, 'it hangs from the joint before it');
        assert.equal(Math.sign(g.position.x), w.side, 'further out than the joint before it');
        let tris = 0;
        for (const c of g.children) if (!w.joints.includes(c)) c.traverse((o) => { if (o.isMesh) tris += (o.geometry.index?.count ?? 0) / 3; });
        assert.ok(tris > 60, `only ${tris} triangles beyond the joint`);
        up = g;
      }
    }
  });

  test(`${type}: the wings bend at the middle through a beat, both sides alike`, () => {
    const m = stand(type);
    m.t = 0;
    run(m, 'chase', 1);
    const list = wingsOf(m.model);
    const seen = list.map((w) => w.joints.map(() => [9, -9]));
    run(m, 'chase', 2, () => list.forEach((w, i) => w.joints.forEach((g, q) => {
      const a = g.rotation.z * w.side;
      assert.ok(Number.isFinite(a) && Number.isFinite(g.rotation.y));
      seen[i][q] = [Math.min(seen[i][q][0], a), Math.max(seen[i][q][1], a)];
      const twin = list[i ^ 1].joints[q];
      assert.ok(Math.abs(g.rotation.z + twin.rotation.z) < 1e-9, 'left and right bend alike');
    })));
    for (const w of seen) {
      const swing = Math.max(...w.map(([a, b]) => b - a));
      assert.ok(swing > (type === 'volcanum' ? 0.2 : 0.5), `the joints only move ${swing.toFixed(2)}`);
      assert.ok(w.reduce((n, [a]) => n + a, 0) < -0.45, 'the tip hangs as the wing lifts');
    }
  });
}

test('the great dragons beat jointed wings in the air, and close them to dive', () => {
  for (const type of ['darksycledragon', 'volcanum']) {
    const m = stand(type);
    m.t = 0;
    const [{ joints, side }] = wingsOf(m.model);
    let low = 9;
    let high = -9;
    run(m, 'air', 3, () => {
      const a = joints.reduce((n, g) => n + g.rotation.z * side, 0);
      [low, high] = [Math.min(low, a), Math.max(high, a)];
    });
    assert.ok(high - low > 1.2, `${type} ${low.toFixed(2)} to ${high.toFixed(2)}`);
    m.t = 0;
    run(m, 'descend', 0.25);
    // Volcanum's wings close by bending down at each joint; the Darksycle's close as a bat's do, flat, elbow back and wrist forward.
    if (type === 'volcanum') assert.ok(joints[1].rotation.z * side < -0.4, `${type} folds to dive`);
    else assert.ok(joints[0].rotation.y * side < -1 && joints[1].rotation.y * side > 1, `${type} folds to dive: ${joints.map((g) => (g.rotation.y * side).toFixed(2))}`);
  }
});

test('Volcanum throws his wings wide open to roar', () => {
  const m = stand('volcanum');
  m.t = 0;
  run(m, 'idle', 1);
  const list = wingsOf(m.model);
  const bend = () => list[0].joints.reduce((n, g) => n + g.rotation.z * list[0].side, 0);
  const folded = bend();
  assert.ok(folded < -0.7, `folded where he stands: ${folded.toFixed(2)}`);
  m.roarT = 1.25;
  for (let i = 0; i < 36; i++) {
    m.roarT -= 1 / 60;
    m.animate(1 / 60, 30);
  }
  assert.ok(bend() > folded + 0.4, `${folded.toFixed(2)} to ${bend().toFixed(2)}`);
});

test('a wing stretches on the way down and gives on the way up, the outer joint after the inner', () => {
  const joints = [new THREE.Group(), new THREE.Group()];
  const at = (ph) => {
    bendWing(joints, 1, { ph, beat: 1 });
    return joints.map((g) => g.rotation.z);
  };
  const [rising, falling] = [at(0), at(Math.PI)];
  for (const q of [0, 1]) assert.ok(rising[q] < -0.4 && falling[q] > 0.1, `${rising[q]} ${falling[q]}`);
  const lowest = [0, 1].map((q) => [...Array(200)].map((_, i) => i * 0.0314).reduce((b, ph) => (at(ph)[q] < at(b)[q] ? ph : b), 0));
  assert.ok(lowest[1] > lowest[0], 'the wave runs out to the tip');
  bendWing(joints, 1, { fold: 1 });
  const shut = joints.map((g) => g.rotation.z);
  bendWing(joints, -1, { fold: 1 });
  joints.forEach((g, q) => assert.equal(g.rotation.z, -shut[q]));
});

test('a dying dragon lets its wings fall shut', () => {
  for (const type of Object.keys(DRAGONS)) {
    const m = stand(type);
    Object.assign(m, { dead: true, deadFlags: {}, deadSide: 1, loot: [1], hvy: 0 });
    for (let i = 0; i < 150; i++) m.deadAnim(1 / 60);
    for (const w of wingsOf(m.model)) for (const g of w.joints) assert.ok(g.rotation.z * w.side < -0.5, `${type}: ${g.rotation.z}`);
  }
});
