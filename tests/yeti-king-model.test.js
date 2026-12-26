import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BOSS_SPECIALS } from '../src/data/bossSpecials.js';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { buildYetiKing } from '../src/entities/yeti.js';
import { KING_KIND, kingBlow } from '../src/entities/yetiKing.js';

const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const V = () => new THREE.Vector3();
const DT = 1 / 60;
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** The King as World 1 drives him, with nothing round him but level ground and a hunter. */
function king(state = 'idle') {
  const heard = [];
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: { tone: (...a) => heard.push(a), hit() {} }, hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, 'yetiking', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1, heard });
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, speed = 0, seen = () => {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    m.t += DT;
    m.z += speed * DT;
    if (m.dead) m.deadAnim(DT); else m.animate(DT, 9);
    m.obj.updateMatrixWorld(true);
    seen(m);
  }
}
/** Where something of his is, by his own height: the same whatever he is scaled to. */
const at = (m, k, v = V()) => m.model.parts[k].localToWorld(v).divideScalar(m.baseScale);
/** The head of the axe, a metre and a half up its haft. */
const blade = (m) => at(m, 'axe', V().set(0, 1.5, 0));
const [HEW, REAP, POUND, BACK] = [0, 1, 2, 3];
const nth = (kind) => {
  for (let n = 4; ; n++) if (strokeOf({ type: 'yetiking', serverId: 'm1', blow: { n } }, 4) === kind) return n;
};
function strike(kind, { winding, landing } = {}) {
  const m = king('chase');
  run(m, 0.4);
  m.stateN = nth(kind);
  m.applyServerAnimState('windup');
  run(m, 0.55, 0, winding);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.12, 0, landing);
  return m;
}
/** How far the palm of his free hand is from the haft. */
function offHaft(m) {
  const palm = m.model.parts.handL.localToWorld(V().set(0, -0.2, 0.05));
  const axe = m.model.parts.axe;
  const [a, b] = [axe.localToWorld(V().set(0, -1.3, 0)), axe.localToWorld(V().set(0, 1.2, 0))];
  return new THREE.Line3(a, b).closestPointToPoint(palm, true, V()).distanceTo(palm) / m.baseScale;
}

test('the Yeti King is one carved body: crown, throne of ice, helms at his belt and the axe he drops in his fist', () => {
  const k = buildYetiKing();
  const all = meshes(k.root);
  const tris = all.reduce((n, o) => n + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, 0);
  assert.equal(tris, k.tris);
  assert.ok(tris > 150000 && tris < 240000, `triangles ${tris}`);
  for (const part of ['hip', 'body', 'throne', 'head', 'jaw', 'beard', 'crown', 'skirts', 'capL', 'capR', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'fingers', 'legL', 'legR', 'kneeL', 'kneeR', 'axe']) assert.ok(k.parts[part], part);
  assert.equal(k.parts.helms.length, 2, 'two helms he has taken');
  assert.ok(meshes(k.parts.head).some((o) => o.material.isMeshBasicMaterial), 'lit eyes');
  assert.ok(!JOINT_TYPES.includes('yetiking'), 'his wrists and ankles are his own');
  // Another of him shares what he is carved of, and is lit by himself.
  const other = buildYetiKing();
  meshes(other.root).forEach((o, i) => {
    assert.equal(o.geometry, all[i].geometry);
    assert.equal(o.userData.sharedGeo, true);
  });
  assert.notEqual(other.mat, k.mat);
});

test('four blows, the same on every screen: he hews, reaps, pounds with his bare fist, and reaps back', () => {
  assert.equal(strokesOf('yetiking'), 4);
  for (const kind of [HEW, REAP, POUND, BACK]) assert.equal(serverAnimState('yetiking', 'windup', kind), 'rakewind');
  let top = 0;
  const hew = strike(HEW, { winding: (m) => { top = Math.max(top, blade(m).y); } });
  assert.ok(top > 4.4, `the axe goes up over his crown: ${top}`);
  assert.ok(blade(hew).y < 1.6 && blade(hew).z > 1.8, `and down before him: ${blade(hew).toArray()}`);
  const sweep = (kind) => {
    let from = null;
    const m = strike(kind, { winding: (o) => { from = blade(o).x; } });
    return blade(m).x - from;
  };
  assert.ok(sweep(REAP) < -1.5, `from his right to his left: ${sweep(REAP)}`);
  assert.ok(sweep(BACK) > 1.5, `and back: ${sweep(BACK)}`);
  let fist = 0;
  const pound = strike(POUND, { winding: (m) => { fist = Math.max(fist, at(m, 'handL').y); } });
  assert.ok(fist > 3.2, `his left fist goes up: ${fist}`);
  assert.ok(at(pound, 'handL').y < 1 && at(pound, 'handL').z > 0.9, `and into the ice: ${at(pound, 'handL').toArray()}`);
});

test('he hews with both hands on the haft, and has it in one the rest of the time', () => {
  let worst = 0;
  strike(HEW, { landing: (m) => { worst = Math.max(worst, offHaft(m)); } });
  assert.ok(worst < 0.4, `his left hand is ${worst} off it`);
  const m = king('idle');
  run(m, 0.5);
  assert.ok(offHaft(m) > 0.6);
});

test('his own attack: the axe over his crown, into the floor, and he leans on it', () => {
  const sp = BOSS_SPECIALS.yetiking;
  const m = king('chase');
  run(m, 0.4);
  m.serverSp = [m.x, m.z, m.yaw, m.x, m.z + 8, 1];
  m.stateN++;
  m.applyServerAnimState(`${sp.name}wind`);
  let top = 0;
  run(m, sp.wind, 0, () => { top = Math.max(top, blade(m).y); });
  assert.equal(kingBlow(m).name, 'avalanche');
  m.stateN++;
  m.applyServerAnimState(sp.name);
  run(m, 0.5);
  assert.ok(top > 4.4, `up: ${top}`);
  assert.ok(blade(m).y < 1.2 && blade(m).z > 2, `down: ${blade(m).toArray()}`);
  assert.ok(m.model.parts.hip.rotation.x + m.model.parts.body.rotation.x > 0.7, 'bent over it');
});

test('he roars as he catches sight of a hunter, and once more when he is half dead', () => {
  const m = king('idle');
  run(m, 0.5);
  assert.equal(m.heard.length, 0);
  m.stateN++;
  m.applyServerAnimState('chase');
  let gape = 0;
  run(m, 1.9, 0, (o) => { gape = Math.max(gape, o.model.parts.jaw.rotation.x); });
  assert.equal(m.heard.length, 3, 'one roar of three notes');
  assert.ok(gape > 0.45, `jaw ${gape}`);
  m.hp = m.maxHp * 0.4;
  run(m, 2);
  assert.equal(m.heard.length, 6);
  run(m, 2);
  assert.equal(m.heard.length, 6, 'only once');
});

test('left alone he strokes his beard, looks his axe over, beats his breast and scratches his belly', () => {
  assert.equal(KING_KIND.habits.length, 4);
  const m = king('idle');
  let near = 9;
  run(m, 60, 0, (o) => {
    near = Math.min(near, at(o, 'handL').distanceTo(at(o, 'body', V().set(0, 1, 1))));
  });
  assert.ok(near < 0.85, `his hand comes to his chest: ${near}`);
});

test('struck down he goes to his knees and then his face; the axe and the crown leave him and lie on the ice', () => {
  for (const side of [1, -1]) {
    const m = king('chase');
    run(m, 0.4);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1], keepBody: true });
    const tall = at(m, 'head').y;
    run(m, 0.5);
    assert.ok(at(m, 'head').y < tall - 0.5, 'his knees give');
    run(m, 1.6);
    assert.ok(at(m, 'head').y < 1.4, `head ${at(m, 'head').y}`);
    assert.ok(m.model.parts.body.getWorldDirection(V()).y < -0.7, 'on his face');
    for (const [k, high] of [['axe', 0.7], ['crown', 1.2]]) {
      const box = new THREE.Box3().setFromObject(m.model.parts[k], true);
      assert.ok(box.min.y / m.baseScale > -0.12 && box.min.y / m.baseScale < 0.12, `${k} lies on the ground: ${box.min.y}`);
      assert.ok(box.getCenter(V()).y / m.baseScale < high, `${k} lies down`);
    }
  }
});
