import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { TIDE_DEN } from '../src/data/tideDen.js';
import { STROKES } from '../src/entities/grandioseAI.js';
import { NECK } from '../src/entities/grandioseForm.js';
import { buildGrandiose } from '../src/entities/grandioseModel.js';
import { Monster } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

const V = () => new THREE.Vector3();
const DT = 1 / 60;
const SEA = TIDE_DEN.water;
const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Grandiose in his lake as World 1 drives him. */
function serpent(state = 'idle', more = {}) {
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => SEA, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: SEA, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'grandiose', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, y: SEA, serverAuthoritative: true, serverId: 'm1', stateN: 1, ...more });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    m.t += DT;
    m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
const at = (o) => o.getWorldPosition(V());
const { parts: P0 } = buildGrandiose();
/** How far each joint of his neck and his back is from the next. */
const links = ({ parts: p }) => [...p.necks, p.head].map((g, i, a) => (i ? at(g).distanceTo(at(a[i - 1])) : 0)).slice(1);

test('Grandiose has a neck of six bones, a back of eleven, two wings, two hands, a crown and lamps', () => {
  assert.deepEqual([P0.necks.length, P0.segs.length, P0.wing.length, P0.arms.length], [NECK.length, 11, 2, 2]);
  for (const g of [...P0.necks, ...P0.segs, P0.head, P0.jaw, P0.fluke, ...P0.arms.flatMap((a) => [a.a, a.f, a.h])]) assert.ok(meshes(g).length, 'nothing carved on a joint');
  for (const id of ['sail', 'fluke', 'frill', 'feeler', 'keel', 'pelvic', 'beard']) assert.ok(P0.fins.of[id], id);
  const lamps = P0.glowMats[0];
  assert.ok(lamps.isMeshBasicMaterial && !lamps.toneMapped, 'they shine whatever the light');
  for (const g of [...P0.necks, ...P0.segs.slice(0, 9), P0.head]) assert.ok(meshes(g).some((o) => o.material === lamps), 'a lamp to every bone of him');
});

test('he rides with his back at the water, his neck standing out of it and his hands under it', () => {
  const m = serpent();
  run(m, 3);
  const p = m.model.parts;
  assert.ok(at(p.head).y > SEA + 3.4, `his head is ${(at(p.head).y - SEA).toFixed(2)} m over the lake`);
  assert.ok(Math.abs(at(p.hub).y - SEA) < 0.6, `his shoulders are ${(at(p.hub).y - SEA).toFixed(2)} m from the surface`);
  for (const a of p.arms) assert.ok(at(a.h).y < SEA - 0.8, 'a hand out of the water');
  const back = p.segs.slice(1).map((g) => at(g).y - SEA);
  assert.ok(Math.max(...back) < 2 && Math.min(...back) > -1.6, `his back lies along the surface: ${back.map((v) => v.toFixed(2))}`);
});

test('whatever he does, his neck keeps its length and his skull is where the pose puts it', () => {
  const calm = serpent();
  run(calm, 0.1);
  const long = links(calm.model);
  for (const state of ['idle', 'chase', 'bitewind', 'slamwind', 'roar', 'jet', 'dive', 'breach']) {
    const m = serpent('chase');
    m.serverAuthoritative = false;
    m.state = state;
    m.t = 0;
    run(m, 1.2, () => links(m.model).forEach((v, i) => assert.ok(Math.abs(v - long[i]) < 0.02, `${state}: bone ${i} is ${v.toFixed(2)} m, not ${long[i].toFixed(2)}`)));
  }
});

test('his tail follows him round a turn, and every bone of his back bends no more than it can', () => {
  const m = serpent('chase');
  let most = 0;
  run(m, 0.5);
  run(m, 1.6, () => {
    m.yaw += 1.4 * DT;
    m.x += Math.sin(m.yaw) * 2 * DT;
    m.z += Math.cos(m.yaw) * 2 * DT;
    most = Math.max(most, ...m.model.parts.segs.slice(1).map((g) => Math.abs(g.rotation.y)));
  });
  assert.ok(most < 0.63, `${most}`);
  const p = m.model.parts;
  const tail = at(p.fluke).sub(at(p.segs[5]));
  const way = Math.atan2(-tail.x, -tail.z);
  assert.ok(m.yaw - way > 0.5, `he has turned to ${m.yaw.toFixed(2)}, and the end of him still lies along ${way.toFixed(2)}`);
});

const way = (n) => strokeOf({ type: 'grandiose', serverId: 'm1', blow: { n } }, STROKES.length);
/** Drives him through the blow of that name and says where things were: as it landed, and at their highest before. */
function blow(name) {
  let n = 2;
  while (STROKES[way(n)] !== name) n++;
  const m = serpent('chase');
  run(m, 0.6);
  const p = m.model.parts;
  const out = { stood: at(p.head), high: -9, left: -9, right: 9 };
  m.stateN = n;
  m.applyServerAnimState('windup');
  const see = () => {
    const h = p.head.localToWorld(V().set(0, 0, 0.9));
    out.high = Math.max(out.high, h.y);
    out.left = Math.max(out.left, h.x);
    out.right = Math.min(out.right, h.x);
    out.jaw = Math.max(out.jaw || 0, p.jaw.rotation.x);
  };
  run(m, 0.55, see);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.02, see);
  out.hit = p.head.localToWorld(V().set(0, 0, 21 * 0.06));
  out.shut = p.jaw.rotation.x;
  run(m, 0.25, see);
  return out;
}

test('four blows on World 1: his jaws, his crown, all of him, and the lake out of his throat', () => {
  assert.equal(strokesOf('grandiose'), STROKES.length);
  const bite = blow('bite');
  assert.ok(bite.jaw > 0.6 && bite.shut < 0.12, `they open ${bite.jaw.toFixed(2)} and are shut ${bite.shut.toFixed(2)} as it lands`);
  // A hunter stands on the platform a stride above the lake, nine metres from the middle of him.
  assert.ok(bite.hit.z > 8 && bite.hit.z < 10.4 && Math.abs(bite.hit.x) < 0.6, `they close ${bite.hit.z.toFixed(1)} m ahead of him`);
  assert.ok(bite.hit.y > TIDE_DEN.floor && bite.hit.y < TIDE_DEN.floor + 1.8, `and ${(bite.hit.y - TIDE_DEN.floor).toFixed(1)} m over the stone`);
  const reap = blow('reap');
  assert.ok(reap.left > 2.5 && reap.right < -2.5, `from his left to his right: ${reap.left.toFixed(1)} to ${reap.right.toFixed(1)}`);
  const slam = blow('slam');
  assert.ok(slam.high > slam.stood.y + 3 && slam.hit.y < SEA + 2, `up to ${slam.high.toFixed(1)} and down to ${slam.hit.y.toFixed(1)}`);
  const spout = blow('spout');
  assert.ok(spout.shut > 0.5, 'his throat is open as it pours');
});

test('he goes under for his breach, and the whole front of him comes out of the lake', () => {
  const m = serpent('chase');
  run(m, 0.5);
  m.serverSp = [m.x, m.z, m.yaw, m.x, m.z + 8, 1];
  m.stateN++;
  m.applyServerAnimState('tidalbreachwind');
  let low = 9;
  let high = -9;
  run(m, 1.35, () => (low = Math.min(low, at(m.model.parts.head).y)));
  m.stateN++;
  m.applyServerAnimState('tidalbreach');
  run(m, 0.75, () => (high = Math.max(high, at(m.model.parts.hub).y)));
  assert.ok(low < SEA - 1, `his head goes ${(SEA - low).toFixed(1)} m under`);
  assert.ok(high > SEA + 2.5, `his shoulders come ${(high - SEA).toFixed(1)} m out`);
});

test('killed he goes over on either side and the lake takes him', () => {
  for (const side of [1, -1]) {
    const m = serpent('chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let high = -9;
    for (let i = 0; i < 96; i++) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      high = Math.max(high, at(m.model.parts.head).y);
    }
    const head = at(m.model.parts.head);
    assert.ok(high > SEA + 5, `he throws up his head: ${high.toFixed(1)}`);
    assert.ok(head.y < SEA + 0.6 && head.x * side > 2, `and lies ${head.y.toFixed(1)} high, ${head.x.toFixed(1)} to the side`);
  }
});
