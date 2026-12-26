import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

// The knights of the Throne of Dawnspire who have bodies of their own.
const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** One of them as World 1 drives him, with nothing round him but flat ground and a hunter. */
function guard(type, state = 'idle') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, type, 0, 0);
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
const head = (m) => m.model.parts.hand.localToWorld(V(0, (m.model.edge[0] + m.model.edge[1]) / 2, 0));
const light = (m) => m.model.fire.color.g;
const at = (o) => o.getWorldPosition(V());
const slay = (m, side) => Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });

test('the Throneguard has a suit of feathered plate of his own, a cape, a crest and a sun in his glaive', () => {
  const a = MONSTER_BUILDERS.holythroneguard();
  const b = MONSTER_BUILDERS.holythroneguard();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  // Four of them hold a hall together.
  assert.ok(tris > 60000 && tris < 102000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const crest = new THREE.Box3().setFromObject(a.parts.head, true).max.y;
  assert.ok(crest > 3.3 && crest < 4, `as tall as he was, crest and all: ${crest}`);
  for (const k of ['cape', 'tail', 'tassel', 'skirts', 'capL', 'capR', 'tasL', 'tasR']) assert.ok(a.parts[k], k);
  for (const k of ['head', 'body', 'hand', 'capL']) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `light in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each shines by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  assert.ok(!JOINT_TYPES.includes('holythroneguard'), 'his wrists and ankles are his own');
});

test('he stands at attention with the glaive in one fist, and takes it in both to fight', () => {
  const L = V();
  const off = (m) => {
    m.model.parts.hand.worldToLocal(m.model.fighter.handL.localToWorld(L.set(0, 0, 0)));
    return Math.hypot(L.x, L.z);
  };
  const m = guard('holythroneguard');
  run(m, 2);
  assert.ok(off(m) > 0.4, 'his left hand is at his side');
  assert.ok(Math.abs(at(m.model.parts.footL).z - at(m.model.parts.footR).z) < 0.12, 'his heels are together');
  for (const state of ['chase', 'windup', 'attack']) {
    const f = guard('holythroneguard', 'chase');
    run(f, 0.8);
    f.stateN++;
    f.applyServerAnimState(state);
    run(f, 0.3);
    run(f, 0.3, () => assert.ok(off(f) < 0.22, `${state}: his left hand is ${off(f)} m from the haft`));
  }
});

test('three blows: he swings the glaive round him, runs it through, and brings it over; the sun in it blazes as each gathers', () => {
  const type = 'holythroneguard';
  assert.equal(strokesOf(type), 3);
  const way = (n) => strokeOf({ type, serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = guard(type, 'chase');
    run(m, 1);
    const before = light(m);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState(type, 'windup', kind));
    const out = { side: [9, -9], far: 0, low: 9, high: 0 };
    const watch = () => {
      const h = head(m);
      out.far = Math.max(out.far, h.z);
      out.low = Math.min(out.low, h.y);
      out.high = Math.max(out.high, h.y);
      out.side = [Math.min(out.side[0], h.x), Math.max(out.side[1], h.x)];
    };
    run(m, 0.55, watch);
    assert.ok(light(m) > before + 0.3, `it burns brighter: ${before} to ${light(m)}`);
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.3, watch);
    return out;
  };
  const sweep = blow(0);
  assert.ok(sweep.side[1] > 1.4 && sweep.side[0] < -0.4 && sweep.far > 1.7 && sweep.low > 0.8, `round him, level: ${JSON.stringify(sweep)}`);
  const thrust = blow(1);
  assert.ok(thrust.far > 2.7 && thrust.high < 2.6 && thrust.low > 1.2 && thrust.side[1] < 1, `straight out before him: ${JSON.stringify(thrust)}`);
  const smash = blow(2);
  assert.ok(smash.high > 3.4 && smash.low < 1.1 && smash.far > 1.8, `over his head and down: ${JSON.stringify(smash)}`);
});

test('struck down he grounds the glaive and stands to attention while the light goes out of him, then falls whole on his back', () => {
  for (const side of [1, -1]) {
    const m = guard('holythroneguard', 'chase');
    run(m, 0.5);
    slay(m, side);
    const p = m.model.parts;
    run(m, 0.55);
    assert.ok(light(m) > 1.2, `the light leaps up: ${light(m)}`);
    run(m, 0.45);
    assert.ok(V(0, 1, 0).transformDirection(p.hand.matrixWorld).y > 0.97, 'the glaive stands up');
    assert.ok(Math.abs(new THREE.Box3().setFromObject(p.hand, true).min.y - m.y) < 0.12, 'on its butt on the ground');
    assert.ok(at(p.head).y > 2.3, 'and he with it');
    run(m, 1.6);
    assert.ok(light(m) < 0.4, `it is nearly out: ${light(m)}`);
    for (const k of ['head', 'body', 'armL', 'legR', 'capR', 'cape']) assert.notEqual(p[k].parent, m.obj, `his ${k} is still on him`);
    assert.equal(p.hand.parent, m.obj, 'the glaive is out of his hand');
    assert.ok(at(p.head).z < at(p.footL).z - 1.5, 'he fell backward');
    for (const k of ['head', 'body', 'hip', 'hand']) assert.ok(new THREE.Box3().setFromObject(p[k], true).min.y > -0.15 && at(p[k]).y - m.y < 1, `his ${k} lies on the ground`);
  }
});
