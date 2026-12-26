import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildSnowYeti, buildYetiKing } from '../src/entities/yeti.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster } from '../src/entities/monsters.js';
import { rakeHand } from '../src/entities/snowYeti.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const tris = (root) => meshes(root).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
const V = () => new THREE.Vector3();
const DT = 1 / 60;

const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A Snow Yeti as World 1 drives it, with nothing round it but flat ground and a hunter. */
function yeti(state = 'idle') {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'snowyeti', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1 });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, speed = 0, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    m.t += DT;
    m.z += speed * DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
/** How high its knuckles and its hips are, in the world's metres. */
const fists = (m) => m.model.parts.fingers.map((f) => f.getWorldPosition(V()));
const hips = (m) => m.model.parts.hips.getWorldPosition(V());

test('the Ravenous Snow Yeti has a body of its own: lighter than the King, drawn as finely, on carved hands and feet', () => {
  const y = buildSnowYeti();
  const king = buildYetiKing();
  assert.equal(y.parts.crown, undefined, 'no crown');
  assert.equal(y.parts.axe, undefined, 'no axe');
  assert.ok(king.parts.crown && king.parts.axe);
  const n = tris(y.root);
  assert.equal(n, y.tris);
  assert.ok(n > 60000 && n < 100000, `triangles ${n}`);
  assert.ok(n < tris(king.root), 'lighter than the King');
  for (const k of ['hips', 'body', 'head', 'jaw', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'legL', 'legR', 'kneeL', 'kneeR']) assert.ok(y.parts[k], k);
  assert.deepEqual(y.parts.strikers.map((s) => s.kind), ['claw', 'claw']);
  assert.ok(meshes(y.parts.head).some((m) => m.material.isMeshBasicMaterial), 'lit eyes');
  assert.ok(!JOINT_TYPES.includes('snowyeti'), 'its wrists and ankles are its own');
  assert.ok(JOINT_TYPES.includes('yetiking'));
  // Its hind feet are on the ground, and its arms are nearly long enough to be.
  y.root.updateMatrixWorld(true);
  y.walk.legs.forEach((L, i) => {
    const h = L.foot.getWorldPosition(V()).y - L.sole;
    if (i < 2) assert.ok(h > 0 && h < 1.2, `hand ${i} hangs ${h} off the ground`);
    else assert.ok(Math.abs(h) < 0.02, `foot ${i} is ${h} off the ground`);
  });
});

test('yetis spawn four at a time: each shares the carved geometry and owns its material', () => {
  const a = buildSnowYeti();
  const b = buildSnowYeti();
  assert.notEqual(a.root, b.root);
  assert.notEqual(a.mat, b.mat, 'a hit flash on one must not light the others');
  const ma = meshes(a.root);
  const mb = meshes(b.root);
  assert.equal(ma.length, mb.length);
  ma.forEach((m, i) => {
    assert.equal(m.geometry, mb[i].geometry, 'shared geometry');
    assert.equal(m.userData.sharedGeo, true, 'Monster.dispose() must leave shared geometry alone');
    if (!m.material.isMeshBasicMaterial) assert.equal(m.material, a.mat);
  });
  for (const k of ['body', 'head', 'armL', 'legL']) assert.notEqual(a.parts[k], b.parts[k], `${k} is posed per yeti`);
  const k1 = buildYetiKing();
  const k2 = buildYetiKing();
  assert.equal(meshes(k1.root)[0].geometry, meshes(k2.root)[0].geometry);
  assert.notEqual(meshes(k1.root)[0].geometry, ma[0].geometry, 'the King keeps his own sculpt');
  assert.ok(meshes(k1.parts.axe).every((m) => m.userData.sharedGeo));
  assert.match(src('../src/entities/monsters.js'), /!o\.userData\.sharedGeo\) o\.geometry\.dispose\(\)/);
});

test('it walks about on two legs, and goes after a hunter on its knuckles', () => {
  const m = yeti('wander');
  run(m, 1.5, 1.2);
  let low = 9;
  run(m, 1.5, 1.2, () => (low = Math.min(low, ...fists(m).map((f) => f.y))));
  assert.ok(m.model.walk.legs.slice(0, 2).every((L) => L.held === 1), 'its hands bear nothing');
  assert.ok(low > 0.3, `its hands swing clear of the ground: ${low}`);
  const back = () => m.model.parts.hips.rotation.x + m.model.parts.body.rotation.x;
  const upright = back();
  m.stateN++;
  m.applyServerAnimState('chase');
  run(m, 1.5, 3.2);
  const down = [9, 9];
  run(m, 1.5, 3.2, () => fists(m).forEach((f, i) => (down[i] = Math.min(down[i], f.y))));
  assert.ok(down.every((y) => y < 1.3), `both hands come down: ${down}`);
  assert.ok(m.model.walk.legs.slice(0, 2).every((L) => L.held < 0.1), 'and bear it');
  assert.ok(back() > upright + 0.3, `bent forward over them: ${upright} to ${back()}`);
});

test('three blows, the same for the windup and the strike: a rake with either hand, two fists, and a bite', () => {
  assert.equal(strokesOf('snowyeti'), 3);
  const way = (n) => strokeOf({ type: 'snowyeti', serverId: 'm1', blow: { n } }, 3);
  const nth = (kind, hand) => {
    for (let n = 2; ; n++) if (way(n) === kind && (!hand || rakeHand({ serverId: 'm1', blow: { n } }) === hand)) return n;
  };
  const blow = (n, watch) => {
    const m = yeti('chase');
    run(m, 0.4);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('snowyeti', 'windup', way(n)));
    const out = { top: [0, 0], front: 0, gape: 0 };
    run(m, 0.55, 0, () => fists(m).forEach((f, i) => (out.top[i] = Math.max(out.top[i], f.y))));
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.05, 0, () => (out.front = Math.max(out.front, ...fists(m).map((f) => f.z - hips(m).z))));
    out.fists = fists(m).map((f) => f.y);
    out.head = m.model.parts.jaw.getWorldPosition(V());
    return out;
  };
  for (const hand of [1, -1]) {
    const r = blow(nth(0, hand));
    const [mine, other] = hand > 0 ? r.top : [...r.top].reverse();
    assert.ok(mine > other + 1.2, `the ${hand > 0 ? 'left' : 'right'} hand goes up: ${r.top}`);
    assert.ok(r.front > 1.4, `it reaches ${r.front} m`);
  }
  const s = blow(nth(1));
  assert.ok(Math.min(...s.top) > 7, `both fists over its head: ${s.top}`);
  assert.ok(Math.max(...s.fists) < 1.6, `and on the ground: ${s.fists}`);
  const b = blow(nth(2));
  assert.ok(b.head.y < 4 && b.head.z > 2.2, `its mouth goes to what it holds: ${b.head.toArray()}`);
});

test('struck down it goes onto its knees and then its face, and lies on the ground', () => {
  for (const side of [1, -1]) {
    const m = yeti('chase');
    run(m, 0.4);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const at = {};
    for (let i = 1; i <= 84; i++) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if (i === 24 || i === 84) at[i] = { hips: hips(m).y, head: m.model.parts.head.getWorldPosition(V()).y, knees: m.model.walk.legs.slice(2).map((L) => L.knee.getWorldPosition(V()).y) };
    }
    assert.ok(at[24].hips < 2.6 && at[24].head > 4, `on its knees, its back still up: ${JSON.stringify(at[24])}`);
    assert.ok(at[84].head < 1.7 && at[84].hips < 1.9, `flat: ${JSON.stringify(at[84])}`);
    let low = 9;
    const v = V();
    m.obj.traverse((o) => {
      const p = o.isMesh && o.geometry.attributes.position;
      if (p) for (let i = 0; i < p.count; i += 3) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).y);
    });
    assert.ok(low > -0.2 && low < 0.2, `it lies on the ground: ${low}`);
  }
});
