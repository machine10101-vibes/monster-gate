import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Holy Knight as World 1 drives him, with nothing round him but flat ground and a hunter. */
function knight(state = 'idle') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, 'holyknight', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 9);
    }
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const head = (m) => m.model.parts.sword.localToWorld(V(0, (m.model.edge[0] + m.model.edge[1]) / 2, 0));
const light = (m) => m.model.fire.color.g;
const at = (o) => o.getWorldPosition(V());

test('the Holy Knight is a suit of white and gold of his own: hammer, horns, cape and the light in his crosses', () => {
  const a = MONSTER_BUILDERS.holyknight();
  const b = MONSTER_BUILDERS.holyknight();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 60000 && tris < 95000, `triangles ${tris}`);
  const size = new THREE.Box3().setFromObject(a.root, true).getSize(V());
  assert.ok(size.y > 3.2 && size.y < 3.9, `as tall as he was: ${size.y}`);
  for (const k of ['sword', 'cape', 'skirts', 'capL', 'capR', 'tasL', 'tasR', 'head']) assert.ok(a.parts[k], k);
  for (const k of ['head', 'body', 'sword', 'capL', 'tasR']) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `light in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each shines by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  meshes(a.root).forEach((m, i) => {
    assert.equal(m.userData.sharedGeo || m.geometry !== meshes(b.root)[i].geometry, true, 'they share the carving, but for the cloth each moves for himself');
  });
  assert.ok(!JOINT_TYPES.includes('holyknight'), 'his wrists and ankles are his own');
});

test('he has the hammer in both hands however he stands and goes', () => {
  for (const state of ['idle', 'chase', 'wander', 'windup', 'attack']) {
    const m = knight('chase');
    run(m, 0.6);
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, 0.3);
    const L = V();
    run(m, state === 'idle' ? 6 : 0.3, () => {
      const p = m.model.parts;
      // From his left palm to the haft, which runs along the hammer's own y.
      p.sword.worldToLocal(m.model.fighter.handL.localToWorld(L.set(0, 0, 0)));
      assert.ok(Math.hypot(L.x, L.z) < 0.22, `${state}: his left hand is ${Math.hypot(L.x, L.z)} m from the haft`);
    });
  }
});

test('three blows: he brings it down, he swings it round, and he heaves it up; his crosses blaze as each gathers', () => {
  assert.equal(strokesOf('holyknight'), 3);
  const way = (n) => strokeOf({ type: 'holyknight', serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = knight('chase');
    run(m, 1);
    const before = light(m);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('holyknight', 'windup', kind));
    const out = { side: [9, -9], far: 0, low: 9, high: 0, wound: [9, 0] };
    const watch = () => {
      const h = head(m);
      out.far = Math.max(out.far, h.z);
      out.low = Math.min(out.low, h.y);
      out.high = Math.max(out.high, h.y);
      out.side = [Math.min(out.side[0], h.x), Math.max(out.side[1], h.x)];
    };
    run(m, 0.55, () => {
      watch();
      out.wound = [Math.min(out.wound[0], head(m).y), Math.max(out.wound[1], head(m).y)];
    });
    assert.ok(light(m) > before + 0.3, `he shines brighter: ${before} to ${light(m)}`);
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.3, watch);
    return out;
  };
  const smash = blow(0);
  assert.ok(smash.wound[1] > 3.6 && smash.low < 0.7 && smash.far > 2, `up over him and onto the ground before him: ${JSON.stringify(smash)}`);
  const sweep = blow(1);
  assert.ok(sweep.side[1] > 1.2 && sweep.side[0] < -0.4 && sweep.far > 1.8 && sweep.low > 0.9, `round him, level: ${JSON.stringify(sweep)}`);
  const rise = blow(2);
  assert.ok(rise.wound[0] < 1.4 && rise.high > 3.4 && rise.far > 1.6, `from beside his knee to over his head: ${JSON.stringify(rise)}`);
});

test('struck down he kneels at his hammer, the light goes up out of him, and he lies whole on the ground under his cape', () => {
  for (const side of [1, -1]) {
    const m = knight('chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const tall = at(p.head).y;
    run(m, 0.8);
    assert.ok(at(p.hip).y < 1.2 && at(p.head).y > tall * 0.45, 'on one knee, his back still up');
    assert.ok(Math.min(at(p.kneeL).y, at(p.kneeR).y) - m.y < 0.35, 'a knee on the ground');
    assert.ok(V(0, 1, 0).transformDirection(p.sword.matrixWorld).y < -0.95, 'the hammer stands on its head');
    assert.ok(Math.abs(new THREE.Box3().setFromObject(p.sword, true).min.y - m.y) < 0.12, 'on the ground before him');
    assert.ok(light(m) > 1.2, `the light leaps up: ${light(m)}`);
    run(m, 1.7);
    assert.ok(light(m) < 0.4, `and is nearly out: ${light(m)}`);
    for (const k of ['head', 'body', 'armL', 'legR', 'capR', 'cape']) assert.notEqual(p[k].parent, m.obj, `his ${k} is still on him`);
    assert.equal(p.hand.parent, m.obj, 'the hammer is out of his hands');
    for (const k of ['head', 'body', 'hip', 'sword']) assert.ok(new THREE.Box3().setFromObject(p[k], true).min.y > -0.15 && at(p[k]).y - m.y < 1, `his ${k} lies on the ground`);
  }
});
