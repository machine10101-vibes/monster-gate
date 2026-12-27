import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { SHADOW_KING_SKILLS } from '../src/data/throneLords.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { onBlade } from '../src/entities/shadowKing.js';

// The Shadow King, lord of the Throne of Hellspire: armour with nobody in it (src/entities/shadowKing.js).
const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Him as World 1 drives him, with nothing round him but flat ground and a hunter. */
function lord(state = 'idle', id = 'm1') {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 14 }, dead: false },
  }, 'shadowking', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    if (m.dead) m.deadAnim(DT);
    else {
      m.t += DT;
      m.animate(DT, 14);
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
const at = (o) => o.getWorldPosition(V());
const box = (o) => new THREE.Box3().setFromObject(o, true);
const light = (m) => m.model.fire.color.g;
const point = (m) => onBlade(m, 1, V());
const root = (m) => onBlade(m, 0, V());
/** One of his attacks: where the point of the sword is, `s` seconds from its landing. `q(from, to, axis)` is how far it went there. */
function skill(name, seen = () => {}) {
  const { wind, strike } = SHADOW_KING_SKILLS[name];
  const m = lord('chase');
  run(m, 1);
  let s = -wind;
  const path = [];
  const each = () => {
    s += DT;
    path.push([s, point(m)]);
    seen(m, s);
  };
  for (const [state, secs] of [[`${name}wind`, wind], [name, strike], ['recover', 0.7]]) {
    m.applyServerAnimState(state);
    run(m, secs, each);
  }
  return (from, to, k) => {
    const v = path.filter(([t]) => t >= from && t <= to).map(([, p]) => p[k]);
    return [Math.min(...v), Math.max(...v)];
  };
}

test('he is a masked helm before a black sun, wings on his shoulders, an old crown at his hip, and nothing between breast and belt but the dark', () => {
  const a = MONSTER_BUILDERS.shadowking();
  const b = MONSTER_BUILDERS.shadowking();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  // There is one of him in the hall.
  assert.ok(tris > 80000 && tris < 130000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const p = a.parts;
  for (const k of ['sun', 'waist', 'cloak', 'relic', 'capL', 'capR', 'tasL', 'tasR', 'skirts', 'hand', 'handL']) assert.ok(meshes(p[k]).length, k);
  const [sun, helm] = [box(meshes(p.sun)[0]), box(meshes(p.head)[0])];
  assert.ok(sun.max.y > 4 && sun.max.y > helm.max.y + 0.5 && sun.getCenter(V()).z < helm.getCenter(V()).z - 0.1, `the sun stands over and behind his helm: ${sun.max.y}`);
  assert.ok(box(p.capR).max.x > 1.3 && box(p.capR).max.y > 3, 'the wings stand out and up');
  assert.ok(box(p.cloak).min.y > 0.02 && box(p.cloak).min.y < 0.5, `his cloak comes to his heels: ${box(p.cloak).min.y}`);
  for (const k of ['head', 'body', 'waist', 'sun', 'cloak', 'hand']) assert.ok(meshes(p[k]).some((m) => m.material === a.fire), `light in his ${k}`);
  // The codex frames him by the outline his meshes give, which no bend of his cloths may swell.
  const [rough, close] = [new THREE.Box3().setFromObject(a.root), box(a.root)];
  assert.ok(rough.max.y < close.max.y + 0.5 && rough.min.y > close.min.y - 0.5, `outline ${rough.min.y} to ${rough.max.y}`);
  assert.notEqual(a.fire, b.fire, 'each burns by himself');
  assert.ok(!JOINT_TYPES.includes('shadowking'), 'his wrists and ankles are his own');
});

test('the dark in him never stops turning, and the sun behind his head stays upright when he looks at you with his head on one side', () => {
  let [tilt, turned] = [0, 0];
  for (const id of ['m1', 'm2', 'm3']) {
    const m = lord('idle', id);
    run(m, 1);
    let was = m.model.parts.waist.rotation.y;
    run(m, 40, () => {
      const p = m.model.parts;
      const by = (p.waist.rotation.y - was + Math.PI * 2) % (Math.PI * 2);
      assert.ok(by > 0.005 && by < 0.4, `${by}`);
      turned += by;
      was = p.waist.rotation.y;
      tilt = Math.max(tilt, Math.abs(p.head.rotation.z));
      const up = V(0, 1, 0).transformDirection(p.sun.matrixWorld);
      assert.ok(Math.abs(up.x) < 0.16, `${id} at ${m.t.toFixed(1)} s: the sun leans ${up.x}`);
    });
  }
  assert.ok(tilt > 0.3 && turned > 60, `${tilt} ${turned}`);
});

test('the Reaping goes level right round him, and the Execution comes from over his crown to the length of the sword before him', () => {
  const reap = skill('reaping');
  assert.ok(reap(-0.3, -0.05, 'x')[1] > 3 && reap(0.05, 0.4, 'x')[0] < -3, `round: ${reap(-0.3, -0.05, 'x')} ${reap(0.05, 0.4, 'x')}`);
  assert.ok(reap(-0.2, 0.3, 'z')[1] > 4.5 && reap(-0.2, 0.3, 'y')[0] > 1.2, `before him, over the floor: ${reap(-0.2, 0.3, 'z')} ${reap(-0.2, 0.3, 'y')}`);
  const cut = skill('execution');
  assert.ok(cut(-0.4, -0.2, 'y')[1] > 9, `up: ${cut(-0.4, -0.2, 'y')}`);
  assert.ok(cut(0, 0.2, 'y')[0] < 2.6 && cut(0, 0.2, 'z')[1] > 6, `and down: ${cut(0, 0.2, 'y')} ${cut(0, 0.2, 'z')}`);
});

test('the Shadowstep goes point first; the Grasp is his empty hand, down to the floor and up', () => {
  let hand = [9, 0];
  const step = skill('shadowstep');
  assert.ok(step(0, 0.3, 'z')[1] > step(-0.4, -0.2, 'z')[1] + 2.5, `from ${step(-0.4, -0.2, 'z')} to ${step(0, 0.3, 'z')}`);
  assert.ok(step(0.05, 0.3, 'y')[0] > 2 && step(0.05, 0.3, 'y')[1] < 4.6, `level: ${step(0.05, 0.3, 'y')}`);
  const sword = skill('grasp', (m, s) => {
    const y = at(m.model.parts.handL).y;
    if (s > -0.5 && s < -0.2) hand[0] = Math.min(hand[0], y);
    if (s > 0 && s < 0.4) hand[1] = Math.max(hand[1], y);
  });
  assert.ok(hand[0] < 2.6 && hand[1] > 5.6, `his hand goes from ${hand[0]} to ${hand[1]}`);
  assert.ok(sword(-0.5, 0.4, 'x')[0] > 1.6, `the sword is out of the way of it: ${sword(-0.5, 0.4, 'x')}`);
});

test('for the Dread and the Nightfall the sword goes into the floor, a good way in, and comes out again', () => {
  for (const [name, up] of [['dread', 3.6], ['nightfall', 6]]) {
    let high = 0;
    const q = skill(name, (m, s) => { if (s > -0.4 && s < -0.25) high = Math.max(high, root(m).y); });
    assert.ok(high > up, `${name}: the sword is held up: ${high}`);
    assert.ok(q(-1, -0.2, 'y')[0] > -0.1, `${name}: over the floor till then: ${q(-1, -0.2, 'y')}`);
    assert.ok(q(0.03, 0.4, 'y')[0] < -0.8 && q(0.03, 0.4, 'y')[0] > -2.6, `${name}: in it: ${q(0.03, 0.4, 'y')}`);
  }
});

test('for the Eclipse he shuts himself up and is flung open, and what light there is in him is the brighter for it', () => {
  let [calm, blaze, shut, open, big] = [0, 0, 9, 0, 0];
  skill('eclipse', (m, s) => {
    const wide = at(m.model.parts.handL).distanceTo(at(m.model.parts.hand));
    if (s < -1.2) calm = light(m);
    if (s > -0.3 && s < -0.1) {
      blaze = Math.max(blaze, light(m));
      shut = Math.min(shut, wide);
      big = Math.max(big, m.model.parts.sun.scale.x);
    }
    if (s > 0 && s < 0.4) open = Math.max(open, wide);
  });
  assert.ok(shut < 2.2 && open > 4.4, `his hands go from ${shut} to ${open} m apart`);
  assert.ok(blaze > calm + 0.4 && big > 1.25, `it gathers: ${calm} to ${blaze}, the sun ${big}`);
});

test('for the Blade Storm his empty hand goes down to the floor, and what comes up comes up with it, twice', () => {
  const sp = BOSS_SPECIALS.shadowking;
  const m = lord('chase');
  run(m, 1);
  const ys = [];
  let s = -sp.wind;
  m.serverSp = [0, 0, 0, 0, 8, 1];
  for (const [state, secs] of [[`${sp.name}wind`, sp.wind], [sp.name, sp.strike]]) {
    m.applyServerAnimState(state);
    run(m, secs, () => { s += DT; ys.push([s, at(m.model.parts.handL).y]); });
  }
  const over = (a, b) => ys.filter(([t]) => t > a && t < b).map(([, y]) => y);
  assert.ok(Math.min(...over(-0.4, -0.1)) < 1.9 && Math.max(...over(0.03, 0.3)) > 5, `down ${Math.min(...over(-0.4, -0.1))} and up ${Math.max(...over(0.03, 0.3))}`);
  assert.ok(Math.min(...over(0.35, 0.55)) < 3 && Math.max(...over(0.58, 0.95)) > 5, `down ${Math.min(...over(0.35, 0.55))} and up ${Math.max(...over(0.58, 0.95))}`);
});

test('struck down his light flares and goes out, and the armour falls where it stood with nobody in it; the old crown rolls out last', () => {
  for (const side of [1, -1]) {
    const m = lord('chase');
    run(m, 1);
    const calm = light(m);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    let blaze = 0;
    run(m, 0.36, () => { blaze = Math.max(blaze, light(m)); });
    assert.ok(blaze > calm + 0.6, `it flares: ${calm} to ${blaze}`);
    assert.notEqual(p.body.parent, m.obj, 'he is still on his feet');
    run(m, 0.3);
    assert.ok(light(m) < 0.05 && p.waist.scale.x < 0.02, `and is out: ${light(m)}, ${p.waist.scale.x}`);
    run(m, 1.35);
    for (const k of ['hand', 'sun', 'head', 'capL', 'capR', 'armL', 'armR', 'legL', 'legR', 'body', 'hip', 'cloak', 'skirts', 'relic']) {
      assert.equal(p[k].parent, m.obj, `the ${k} has come away`);
      assert.ok(box(p[k]).min.y > -0.3 && at(p[k]).y - m.y < 1.5, `the ${k} lies on the floor: ${box(p[k]).min.y} ${at(p[k]).y}`);
    }
    assert.ok(at(p.relic).z > at(p.hip).z + 0.8, `the crown has rolled clear: ${at(p.relic).z}`);
  }
});
