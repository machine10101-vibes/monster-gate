import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { FX } from '../src/entities/demonAI.js';
import { buildGreaterDemon, greaterBlow, GREATER_DUR } from '../src/entities/greaterDemon.js';
import { GREATER } from '../src/entities/greaterDemonForm.js';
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
function demon(state = 'idle', heightAt = () => 0, type = 'greaterdemon') {
  const heard = [];
  const game = {
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: { tone: (...a) => heard.push(a), hit() {} }, hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  };
  const m = new Monster(game, type, 0, 0);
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
const at = (m, k) => m.model.parts[k].getWorldPosition(V());
const links = (C) => Array.from({ length: C.p.length / 3 }, (_, i) => V().fromArray(C.p, i * 3));
const [SMITE, SWEEP, STAMP, BACK] = [0, 1, 2, 3];
const nth = (kind) => {
  for (let n = 4; ; n++) if (strokeOf({ type: 'greaterdemon', serverId: 'm1', blow: { n } }, 4) === kind) return n;
};
/** Winds it up for that blow, and lets it land. */
function strike(m, kind, { winding, landing } = {}) {
  m.stateN = nth(kind);
  m.applyServerAnimState('windup');
  run(m, 0.55, 0, winding);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.12, 0, landing);
}

test('the Greater Demon is one carved body on cloven hooves: tail, jaw, claws, and a chain of its own on each wrist', () => {
  const d = buildGreaterDemon();
  for (const k of ['hip', 'body', 'head', 'jaw', 'skirts', 'footL', 'footR']) assert.ok(d.parts[k]?.isObject3D, k);
  assert.equal(d.parts.tail.length, GREATER.tails.length);
  assert.deepEqual(d.parts.strikers.map((s) => s.kind), ['claw', 'claw']);
  assert.equal(d.fighter.weapon, null, 'it carries nothing');
  const n = meshes(d.root).reduce((k, m) => k + m.geometry.index.count / 3, 0);
  assert.ok(n > 40000 && n < 90000, `triangles ${n}`);
  assert.ok(!JOINT_TYPES.includes('greaterdemon'), 'its wrists and hocks are its own');
  assert.deepEqual(d.chains.map((c) => c.joints.length), [GREATER.lengths, GREATER.lengths]);
  for (const c of d.chains) for (const j of c.joints) assert.ok(meshes(j).length, 'every length has links');
  const other = buildGreaterDemon();
  assert.notEqual(other.fire, d.fire);
  assert.notEqual(other.mat, d.mat, 'a hit flash on one must not light the others');
  assert.equal(meshes(other.root)[0].geometry, meshes(d.root)[0].geometry, 'they share the carved geometry');
  const lit = meshes(d.parts.head).filter((m) => m.material.isMeshBasicMaterial);
  assert.ok(lit.length && lit.every((m) => m.material === d.fire), 'its eyes burn');
  // It is red: more red than green and blue together over most of its breast that is not rock.
  const c = d.parts.body.children.find((o) => o.isMesh && o.material === d.mat).geometry.attributes.color;
  let red = 0;
  for (let i = 0; i < c.count; i++) if (c.getX(i) > c.getY(i) + c.getZ(i)) red++;
  assert.ok(red > c.count * 0.4, `${red} of ${c.count}`);
});

test('it stands over a Lesser Demon, on its hooves, whatever it is about', () => {
  const top = (m) => new THREE.Box3().setFromObject(m.model.parts.head, true).max.y;
  const [big, small] = [demon(), demon('idle', undefined, 'lesserdemon')];
  for (const m of [big, small]) run(m, 0.5);
  assert.ok(top(big) > top(small) * 1.4, `${top(small)} and ${top(big)}`);
  // It may be pawing the ground with one of them.
  const low = { footL: 9, footR: 9 };
  run(big, 6, 0, () => { for (const k in low) low[k] = Math.min(low[k], new THREE.Box3().setFromObject(big.model.parts[k], true).min.y); });
  for (const k in low) assert.ok(Math.abs(low[k]) < 0.05, `${k} ${low[k]}`);
});

test('its chains hang from the shackles and drag along the ground, on the level and on a slope', () => {
  for (const [state, speed, tilt] of [['idle', 0, 0], ['wander', 1, 0], ['chase', 3.4, 0], ['chase', 2, 0.2]]) {
    const ground = (x, z) => 0 + z * tilt;
    const m = demon(state, ground);
    const step = (secs, seen = () => {}) => run(m, secs, speed, () => { m.y = ground(m.x, m.z); seen(); });
    step(2.6);
    let [down, frames] = [0, 0];
    step(2, () => m.model.chains.forEach((C) => {
      const p = links(C);
      assert.ok(p[0].distanceTo(C.from.localToWorld(V().set(...C.at))) < 1e-3, 'fastened to its shackle');
      for (let j = 1; j < p.length; j++) {
        assert.ok(Math.abs(p[j].distanceTo(p[j - 1]) - C.length * m.obj.scale.y) < 0.03, `no length stretches: ${p[j].distanceTo(p[j - 1])}`);
        assert.ok(p[j].y > ground(p[j].x, p[j].z) - 0.2, `${state} ${speed}: none of it goes into the ground: ${p[j].y}`);
      }
      const end = p[p.length - 1];
      frames++;
      if (end.y < ground(end.x, end.z) + 0.2) down++;
    }));
    // (At a run he is on his feet and not in a crouch, and off the ground between them: his chains leave the floor a little oftener.)
    assert.ok(down > frames * 0.55, `${state} ${speed}: its end drags: ${down} of ${frames}`);
  }
});

test('it smites with both fists from over its head, and the ground breaks once', () => {
  assert.equal(strokesOf('greaterdemon'), 4);
  const m = demon('chase');
  run(m, 0.4);
  let shocks = 0;
  m.game.vfx = null;
  m.game.fx = { dust() {}, burst() {}, emit() {}, shockwave: () => shocks++ };
  let [top, lit] = [0, 0];
  strike(m, SMITE, { winding: () => { top = Math.max(top, Math.min(at(m, 'handL').y, at(m, 'handR').y)); lit = Math.max(lit, m.model.mat.emissive.r); } });
  assert.equal(m.state, serverAnimState('greaterdemon', 'attack', SMITE));
  assert.ok(lit > 0.02, `its hide burns as a warning: ${lit}`);
  assert.ok(top > 3.4, `both hands go up over it: ${top}`);
  for (const k of ['handL', 'handR']) {
    const p = at(m, k);
    assert.ok(p.y < 1.1 && p.z > 1.2 && p.z < 3.6, `${k} comes down before it: ${p.toArray()}`);
  }
  for (const C of m.model.chains) assert.ok(links(C).pop().z > at(m, 'handL').z, 'and the chains out before them');
  assert.equal(shocks, 1);
  m.stateN++;
  m.applyServerAnimState('recover');
  run(m, 1.6);
  assert.equal(shocks, 1);
  assert.ok(Math.abs(m.model.parts.body.rotation.y) < 0.12, 'squared up again');
});

test('it swings the chain on either wrist round at the length of its arm, or lifts a hoof and stamps', () => {
  for (const [kind, i] of [[SWEEP, 1], [BACK, 0]]) {
    const m = demon('chase');
    run(m, 0.4);
    const side = i ? 1 : -1;
    const end = () => links(m.model.chains[i]).pop();
    let [out, far, past] = [0, 0, 9];
    strike(m, kind, { winding: () => (out = Math.max(out, end().x * side)), landing: () => { far = Math.max(far, end().z); past = Math.min(past, end().x * side); } });
    assert.ok(out > 2.4, `${kind}: out at its side: ${out}`);
    assert.ok(far > 2.6 && far < 5.4, `${kind}: across before it: ${far}`);
    run(m, 0.2, 0, () => (past = Math.min(past, end().x * side)));
    assert.ok(past < 0, `${kind}: and past it: ${past}`);
  }
  const m = demon('chase');
  run(m, 0.4);
  const flat = at(m, 'footR').y;
  let up = 0;
  strike(m, STAMP, { winding: () => (up = Math.max(up, at(m, 'footR').y)) });
  assert.ok(up > flat + 0.5, `the hoof comes up: ${flat} to ${up}`);
  assert.ok(at(m, 'footR').y < flat + 0.08, `and down: ${at(m, 'footR').y}`);
});

test('on its own it goes through the same blows in its own states', () => {
  const m = { type: 'greaterdemon', clawN: 1, state: 'slamwind', t: GREATER_DUR.wind };
  assert.ok(greaterBlow(m).s < 0, 'not down before it strikes');
  Object.assign(m, { state: 'slam', t: GREATER_DUR.hit * 0.45 });
  assert.ok(Math.abs(greaterBlow(m).s) < 1e-6, 'down as it does its damage');
  Object.assign(m, { state: 'recover', t: 0 });
  assert.ok(greaterBlow(m).s > 0);
  assert.equal(greaterBlow({ ...m, state: 'chase' }), null);
  assert.equal(new Set([0, 1, 2, 3, 4].map((clawN) => greaterBlow({ ...m, clawN }).name)).size, 4);
});

test('it bellows as it catches sight of a hunter, its arms thrown wide and its head back', () => {
  const m = demon('idle');
  run(m, 0.6);
  const wide = () => Math.abs(at(m, 'handL').x - at(m, 'handR').x);
  const [apart, shut] = [wide(), m.model.parts.jaw.rotation.x];
  m.heard.length = 0;
  m.stateN++;
  m.applyServerAnimState('chase');
  let [w, gape] = [0, 0];
  run(m, 1.2, 0, () => {
    w = Math.max(w, wide());
    gape = Math.max(gape, m.model.parts.jaw.rotation.x);
  });
  assert.ok(m.heard.length >= 3, 'and it can be heard');
  assert.ok(w > apart + 0.8, `${apart} to ${w}`);
  assert.ok(gape > shut + 0.4, `${shut} to ${gape}`);
});

test('struck down it goes to its knees and over on its face, lies on the ground with its chains, and its fire goes out', () => {
  for (const side of [1, -1]) {
    const m = demon('chase');
    run(m, 0.5);
    const was = m.model.fire.color.r;
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    let low = 9;
    for (let s = 0; s < 2.2; s += DT) {
      m.deadAnim(DT);
      m.obj.updateMatrixWorld(true);
      if (s > 0.2) for (const k of ['head', 'handL', 'handR']) low = Math.min(low, at(m, k).y);
    }
    assert.ok(low > -0.03, `nothing goes under: ${low}`);
    const fore = V().set(0, 0, 1).transformDirection(m.model.parts.body.matrixWorld);
    assert.ok(fore.y < -0.85, `on its face: ${fore.y}`);
    for (const k of ['hip', 'body', 'head']) assert.ok(at(m, k).y < 1.4, `${k} is down: ${at(m, k).y}`);
    const tip = m.model.parts.tail.at(-1).getWorldPosition(V());
    assert.ok(tip.y < 1.45, `its tail lies along it: ${tip.y}`);
    for (const C of m.model.chains) assert.ok(links(C).pop().y < 0.25, 'the chains lie on the ground');
    assert.ok(m.model.fire.color.r < was * 0.4, 'the fire is out');
    // With nothing left on it, it has burnt away before it is taken off the field.
    m.loot = null;
    for (let s = 2.2; s < FX.greaterdemon.deathDur - 0.05; s += DT) m.deadAnim(DT);
    assert.ok(m.obj.scale.y < 0.3, `gone: ${m.obj.scale.y}`);
  }
});
