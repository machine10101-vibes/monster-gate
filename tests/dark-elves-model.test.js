import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { strokeOf } from '../src/entities/blow.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const DT = 1 / 60;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** A dark elf as World 1 drives him, with nothing round him but flat ground and a hunter. */
function elf(type, state = 'idle') {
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
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let s = 0; s < secs - 1e-6; s += DT) {
    m.z += speed * DT;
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
const light = (m) => m.model.fire.color.g;
const at = (o) => o.getWorldPosition(V());
/** The point of what he holds. */
const point = (m, node = m.model.parts.sword) => node.localToWorld(V(0, m.model.edge[1], 0));
/** One of his blows, from its first moment: where the point of his weapon goes, by `s` seconds from the landing. */
function blow(type, kind, node) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = elf(type, 'chase');
  run(m, 1);
  const calm = light(m);
  const track = [];
  const seen = (s0) => { let s = s0; return () => track.push([(s += DT), point(m, node?.(m.model.parts)), at(m.model.parts.hip).y]); };
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, 0.55, { seen: seen(-0.55) });
  const lit = light(m);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: seen(0) });
  const span = (from, to, k) => { const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]); return [Math.min(...v), Math.max(...v)]; };
  return { m, track, span, brighter: lit - calm };
}

const LOOKS = {
  darkelfscout: { tris: [38000, 62000], tall: [2.2, 2.7], own: ['cloak', 'tail', 'skirts', 'capL', 'capR', 'earL', 'earR', 'jaw', 'sword'], lit: ['head', 'hip', 'capR', 'sword'] },
};

test('each dark elf is a body of his own, carved once and lit by himself', () => {
  for (const [type, L] of Object.entries(LOOKS)) {
    const a = MONSTER_BUILDERS[type]();
    const b = MONSTER_BUILDERS[type]();
    const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris > L.tris[0] && tris < L.tris[1], `${type}: ${tris} triangles`);
    const box = new THREE.Box3().setFromObject(a.root, true);
    assert.ok(box.max.y > L.tall[0] && box.max.y < L.tall[1], `${type} stands ${box.max.y} m tall`);
    for (const k of L.own) assert.ok(a.parts[k], `${type}: ${k}`);
    for (const k of L.lit) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `${type}: light in his ${k}`);
    assert.notEqual(a.fire, b.fire, 'each shines by himself');
    assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
    assert.equal(meshes(a.parts.head)[0].geometry, meshes(b.parts.head)[0].geometry, 'they share the carving');
    assert.ok(!JOINT_TYPES.includes(type), 'his wrists and ankles are his own');
  }
});

test('the Scout has three cuts: down from over his head, up across him, and a thrust from almost on the ground', () => {
  assert.equal(strokesOf('darkelfscout'), 3);
  const fall = blow('darkelfscout', 0);
  assert.ok(fall.span(-0.3, -0.05, 'y')[1] > 2.7, `the blade goes up over him: ${fall.span(-0.3, -0.05, 'y')}`);
  assert.ok(fall.span(0, 0.12, 'y')[0] < 0.8 && fall.span(0, 0.12, 'z')[1] > 1.4, 'and comes down before him');
  assert.ok(fall.brighter > 0.3, 'its edge blazes as it gathers');
  const back = blow('darkelfscout', 1);
  assert.ok(back.span(-0.3, -0.05, 'x')[1] < 0.6 && back.span(0, 0.2, 'x')[1] > 0.9, `from one side to the other: ${back.span(-0.3, -0.05, 'x')} ${back.span(0, 0.2, 'x')}`);
  const dart = blow('darkelfscout', 2);
  const low = Math.min(...dart.track.map(([, , y]) => y));
  assert.ok(low < 0.85, `he goes right down: his hips are ${low} m up`);
  assert.ok(dart.span(0, 0.1, 'z')[1] > 1.9, `and out at full stretch: ${dart.span(0, 0.1, 'z')}`);
});

test('his cloak and his hair stream behind him as he runs, and hang as he stands', () => {
  const m = elf('darkelfscout', 'idle');
  run(m, 2);
  const back = (k) => m.model.parts[k].rotation.x + (k === 'cloak' ? m.model.parts.hip.rotation.x + m.model.parts.body.rotation.x : 0);
  const [cloak, tail] = [back('cloak'), back('tail')];
  m.applyServerAnimState('chase');
  run(m, 1.5, { speed: 3.8 });
  assert.ok(back('cloak') > cloak + 0.25, `his cloak blows out: ${cloak} to ${back('cloak')}`);
  assert.ok(back('tail') > tail + 0.15, `and his hair: ${tail} to ${back('tail')}`);
});

test('struck down he falls on his face, his blade rings beside him, and the light goes out of him', () => {
  for (const [type] of Object.entries(LOOKS)) for (const side of [1, -1]) {
    const m = elf(type, 'chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(m, 1.9);
    const p = m.model.parts;
    for (const k of ['head', 'body', 'hip', 'kneeL', 'kneeR']) assert.ok(at(p[k]).y - m.y < 0.6, `${type}: his ${k} is on the ground (${at(p[k]).y - m.y})`);
    const low = new THREE.Box3().setFromObject(m.obj, true).min.y - m.y;
    assert.ok(low > -0.12, `${type}: nothing of him goes into it: ${low}`);
    assert.ok(new THREE.Box3().setFromObject(p.sword, true).max.y - m.y < 0.4, 'what he held lies flat');
    assert.ok(light(m) < 0.3, `${type}: ${light(m)}`);
  }
});
