import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { FX } from '../src/entities/demonAI.js';
import { blowOf, buildLesserDemon, clawSide, LESSER_DUR } from '../src/entities/lesserDemon.js';
import { LESSER, LESSER_U } from '../src/entities/lesserDemonForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster } from '../src/entities/monsters.js';
import { strokeOf } from '../src/entities/blow.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';

const meshes = (root) => {
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const V = () => new THREE.Vector3();
const DT = 1 / 60;
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** One as World 1 drives it, with nothing round it but level ground and a hunter. */
function demon(state = 'idle', heightAt = () => 0) {
  const heard = [];
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  game.audio = { tone: (...a) => heard.push(a), hit() {} };
  const m = new Monster(game, 'lesserdemon', 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'm1', stateN: 1, heard });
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
/** The ends of its claws: its left hand's, then its right's. */
const claws = (m) => m.model.parts.arms.map((a) => a.finger.localToWorld(V().set(0, -8 * LESSER_U, -2 * LESSER_U)));
/** The points of a chain, from the shackle to its end. */
const links = (C) => Array.from({ length: C.p.length / 3 }, (_, i) => V().fromArray(C.p, i * 3));
const way = (n) => strokeOf({ type: 'lesserdemon', serverId: 'm1', blow: { n } }, 3);
const nth = (kind, hand) => {
  for (let n = 4; ; n++) if (way(n) === kind && (!hand || clawSide({ serverAuthoritative: true, blow: { n } }) === hand)) return n;
};

test('the Lesser Demon is one carved body with claws, a barbed tail, and a chain of its own on each wrist', () => {
  const d = buildLesserDemon();
  for (const k of ['hips', 'body', 'chest', 'neck', 'head', 'jaw', 'hem']) assert.ok(d.parts[k]?.isObject3D, k);
  assert.equal(d.parts.tail.length, 4);
  assert.deepEqual(d.parts.arms.map((a) => a.side), [1, -1]);
  assert.deepEqual(d.parts.strikers.map((s) => s.kind), ['claw', 'claw']);
  const n = meshes(d.root).reduce((k, m) => k + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
  assert.ok(n > 25000 && n < 60000, `triangles ${n}`);
  assert.ok(!JOINT_TYPES.includes('lesserdemon'), 'its wrists and hocks are its own');
  for (const a of d.parts.arms) {
    assert.equal(a.chain.length, LESSER.lengths);
    for (const seg of a.chain) assert.ok(meshes(seg).length, 'every length has links');
  }
  // The fire in its eyes and its hide is lit from inside, and is its own to brighten and put out.
  const lit = meshes(d.parts.head).filter((m) => m.material.isMeshBasicMaterial);
  assert.ok(lit.length && lit.every((m) => m.material === d.fire));
  const other = buildLesserDemon();
  assert.notEqual(other.fire, d.fire);
  assert.notEqual(other.mat, d.mat, 'a hit flash on one must not light the others');
  assert.equal(meshes(other.root)[0].geometry, meshes(d.root)[0].geometry, 'they share the carved geometry');
  // It stands on its toes.
  d.root.updateMatrixWorld(true);
  for (const L of d.walk.legs) assert.ok(Math.abs(L.toes.getWorldPosition(V()).y - LESSER.pad * LESSER_U) < 0.03);
});

test('its chains hang from the shackles and trail along the ground, on the level and on a slope, however it goes', () => {
  for (const [state, speed, tilt] of [['idle', 0, 0], ['wander', 0.8, 0], ['chase', 1.5, 0], ['chase', 3.6, 0], ['chase', 2, 0.2]]) {
    const ground = (x, z) => 0 + z * tilt;
    const m = demon(state, ground);
    const step = (secs, seen = () => {}) => run(m, secs, speed, () => {
      m.y = ground(m.x, m.z);
      seen();
    });
    step(1.5);
    let down = 0;
    let frames = 0;
    let behind = 0;
    step(2, () => {
      m.model.chains.forEach((C, i) => {
        const p = links(C);
        const cuff = m.model.parts.arms[i].cuff.localToWorld(V().set(...C.at));
        assert.ok(p[0].distanceTo(cuff) < 1e-3, 'fastened to its shackle');
        for (let j = 1; j < p.length; j++) {
          assert.ok(Math.abs(p[j].distanceTo(p[j - 1]) - C.length * m.obj.scale.y) < 0.02, `no length stretches: ${p[j].distanceTo(p[j - 1])}`);
          assert.ok(p[j].y > ground(p[j].x, p[j].z) - 0.14, `${state} ${speed}: none of it goes into the ground: ${p[j].y}`);
          assert.ok(p[j].y < p[0].y + 0.3, `${state} ${speed}: it hangs: ${p[j].y} from ${p[0].y}`);
        }
        const end = p[p.length - 1];
        frames++;
        if (end.y < ground(end.x, end.z) + 0.12) down++;
        if (end.z < p[0].z) behind++;
      });
    });
    if (speed < 2) assert.ok(down > frames * 0.5, `${state} ${speed}: its end drags: ${down} of ${frames}`);
    else assert.ok(behind > frames * 0.9, `running, they stream out behind: ${behind} of ${frames}`);
  }
});

test('its shackles slip down its arms as it puts up its hands, and back when it lowers them', () => {
  const m = demon('chase');
  run(m, 0.5);
  const at = () => m.model.parts.arms.map((a) => a.cuff.position.y);
  const low = at();
  const n = nth(0, 1);
  m.stateN = n;
  m.applyServerAnimState('windup');
  let top = -9;
  run(m, 0.5, 0, () => (top = Math.max(top, at()[0])));
  assert.ok(top > low[0] + 0.05, `up its left arm: ${low[0]} to ${top}`);
  m.applyServerAnimState('idle');
  run(m, 2);
  assert.ok(Math.abs(at()[0] - low[0]) < 0.01, 'and over its wrist again');
});

test('three blows with either hand: a rake down over its shoulder, both hands across, and the chain round its head', () => {
  assert.equal(strokesOf('lesserdemon'), 3);
  for (const hand of [1, -1]) for (const kind of [0, 1, 2]) {
    const m = demon('chase');
    run(m, 0.4);
    const n = nth(kind, hand);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState('lesserdemon', 'windup', kind));
    assert.equal(clawSide(m), hand);
    const mine = hand > 0 ? 0 : 1;
    let top = 0;
    let lit = 0;
    run(m, 0.55, 0, () => {
      top = Math.max(top, claws(m)[mine].y);
      lit = Math.max(lit, m.model.mat.emissive.r);
    });
    assert.ok(lit > 0.02, `its skin burns as a warning: ${lit}`);
    assert.ok(top > (kind === 1 ? 1.2 : 1.7), `${kind} ${hand}: the hand goes up: ${top}`);
    m.stateN++;
    m.applyServerAnimState('attack');
    assert.equal(clawSide(m), hand, 'the blow comes from the hand that was drawn back');
    assert.ok(blowOf(m).s > -0.1);
    // How far off it lands: its claws, or the end of its chain.
    let out = 0;
    let end = null;
    run(m, 0.12, 0, () => {
      out = Math.max(out, claws(m)[mine].z);
      const p = links(m.model.chains[mine]).pop();
      if (!end || p.z > end.z) end = p;
    });
    if (kind === 2) assert.ok(end.z > 1.9 && end.z < 3.4 && end.y < 1.4, `the chain comes down ${end.z} m off, ${end.y} up`);
    else assert.ok(out > 1 && out < 2.8, `${kind} ${hand}: its claws reach ${out} m`);
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, 1.4);
    assert.ok(Math.abs(m.model.parts.body.rotation.y) < 0.12, `squared up again: ${m.model.parts.body.rotation.y}`);
  }
});

test('on its own it goes through the same blows in its own states', () => {
  const m = { type: 'lesserdemon', clawN: 1, state: 'clawwind', t: LESSER_DUR.wind };
  assert.ok(blowOf(m).s < 0, 'not down before it strikes');
  Object.assign(m, { state: 'claw', t: LESSER_DUR.hit * 0.4 });
  assert.ok(Math.abs(blowOf(m).s) < 1e-6, 'down as it does its damage');
  Object.assign(m, { state: 'recover', t: 0 });
  assert.ok(blowOf(m).s > 0);
  assert.equal(blowOf({ ...m, state: 'chase' }), null);
  assert.equal(new Set([0, 1, 2, 3].map((clawN) => blowOf({ ...m, clawN }).way)).size, 3);
});

test('it shrieks as it catches sight of a hunter, its arms thrown wide', () => {
  const m = demon('idle');
  run(m, 0.6);
  const wide = () => Math.abs(claws(m)[0].x - claws(m)[1].x);
  const [apart, shut] = [wide(), m.model.parts.jaw.rotation.x];
  m.heard.length = 0;
  m.stateN++;
  m.applyServerAnimState('chase');
  let [w, gape] = [0, 0];
  run(m, 0.6, 0, () => {
    w = Math.max(w, wide());
    gape = Math.max(gape, m.model.parts.jaw.rotation.x);
  });
  assert.ok(m.heard.length >= 3, 'and it can be heard');
  assert.ok(w > apart + 0.6, `${apart} to ${w}`);
  assert.ok(gape > shut + 0.3);
});

test('struck down it goes over on its side, whichever way, lies on the ground with its chains, and its fire goes out', () => {
  for (const side of [1, -1]) {
    const m = demon('chase');
    run(m, 0.5);
    const was = m.model.fire.color.r;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let low = 9;
    for (let s = 0; s < 1.5; s += DT) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if (s > 0.2) for (const o of [m.model.parts.head, ...m.model.parts.arms.map((a) => a.hand), ...m.model.parts.tail]) low = Math.min(low, o.getWorldPosition(V()).y - m.y);
    }
    assert.ok(low > -0.03, `nothing goes under: ${low}`);
    const across = V().set(1, 0, 0).transformDirection(m.model.parts.body.matrixWorld);
    assert.ok(Math.abs(across.y) > 0.85, `on its side: ${across.y}`);
    for (const k of ['hips', 'body', 'head']) assert.ok(m.model.parts[k].getWorldPosition(V()).y - m.y < 0.75, `${k} is down`);
    for (const C of m.model.chains) assert.ok(links(C).pop().y - m.y < 0.2, 'the chains lie on the ground');
    assert.ok(m.model.fire.color.r < was * 0.4, 'the fire is out');
    // With nothing left on it, it has burnt away before it is taken off the field.
    m.loot = null;
    for (let s = 1.5; s < FX.lesserdemon.deathDur - 0.05; s += DT) m.deadAnim(DT);
    assert.ok(m.obj.scale.y < 0.2, `gone: ${m.obj.scale.y}`);
  }
});
