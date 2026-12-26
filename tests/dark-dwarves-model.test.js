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
/** A dark dwarf as World 1 drives him, with nothing round him but flat ground and a hunter. */
function dwarf(type, state = 'idle') {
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
/** One of his blows from its first moment: `seen(m, s)` each frame, s seconds from the landing. */
function blow(type, kind, seen, { wind = 0.55, hit = 'attack' } = {}) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = dwarf(type, 'chase');
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState(hit);
  run(m, 0.35, { seen: each });
  return m;
}

/** A shot takes 0.8 s to get ready (FEL_BOLT), and World 1 says 'attack' as it leaves. */
const SHOT = { wind: 0.8 };

const LOOKS = {
  darkdwarfwarrior: { tris: [48000, 78000], tall: [1.9, 2.3], own: ['skirts', 'beard', 'capL', 'capR', 'jaw', 'hand'], lit: ['head', 'hip', 'capL', 'capR', 'hand'] },
  darkdwarfcannoneer: { tris: [55000, 90000], tall: [1.8, 2.2], own: ['skirts', 'beard', 'capL', 'capR', 'jaw', 'hand', 'gun', 'muzzle'], lit: ['head', 'beard', 'hand'], shot: true, thick: 0.7 },
  darkdwarfhunter: { tris: [60000, 92000], tall: [1.8, 2.4], own: ['skirts', 'cloak', 'beard', 'capL', 'capR', 'jaw', 'hand', 'gun', 'muzzle', 'bolt', 'stringL', 'stringR'], lit: ['head', 'hip', 'hand', 'bolt'], shot: true },
};

test('each dark dwarf is a body of his own, carved once and lit by himself, half as broad as he is tall', () => {
  for (const [type, L] of Object.entries(LOOKS)) {
    const a = MONSTER_BUILDERS[type]();
    const b = MONSTER_BUILDERS[type]();
    const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris > L.tris[0] && tris < L.tris[1], `${type}: ${tris} triangles`);
    const box = new THREE.Box3().setFromObject(a.root, true);
    assert.ok(box.max.y > L.tall[0] && box.max.y < L.tall[1], `${type} stands ${box.max.y} m tall`);
    const wide = at(a.parts.capR).x - at(a.parts.capL).x;
    assert.ok(wide > 0.75, `${type}: ${wide} m from shoulder to shoulder`);
    for (const k of L.own) assert.ok(a.parts[k], `${type}: ${k}`);
    for (const k of L.lit) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `${type}: light in his ${k}`);
    assert.notEqual(a.fire, b.fire, 'each shines by himself');
    assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
    assert.equal(meshes(a.parts.head)[0].geometry, meshes(b.parts.head)[0].geometry, 'they share the carving');
    assert.ok(!JOINT_TYPES.includes(type), 'his wrists and ankles are his own');
  }
});

test('the Warrior has three blows: over his head into the ground, across from one side to the other, and up off the ground', () => {
  const type = 'darkdwarfwarrior';
  assert.equal(strokesOf(type), 3);
  /** Where the head of his hammer goes: [least, most] between two moments. */
  const follow = (kind) => {
    const track = [];
    const m = blow(type, kind, (o, s) => track.push([s, o.model.parts.hand.localToWorld(V(0, (o.model.edge[0] + o.model.edge[1]) / 2, 0)), light(o)]));
    const span = (from, to, k) => { const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]); return [Math.min(...v), Math.max(...v)]; };
    return { m, span, glow: Math.max(...track.map(([, , g]) => g)) - track[0][2] };
  };
  const smash = follow(0);
  assert.ok(smash.span(-0.3, -0.05, 'y')[1] > 2.2, `up over him: ${smash.span(-0.3, -0.05, 'y')}`);
  assert.ok(smash.span(0, 0.12, 'y')[0] < 0.5 && smash.span(0, 0.12, 'z')[1] > 1.2, `and into the ground before him: ${smash.span(0, 0.12, 'y')} ${smash.span(0, 0.12, 'z')}`);
  assert.ok(smash.glow > 0.3, `the runes blaze as he gathers: ${smash.glow}`);
  const sweep = follow(1);
  assert.ok(sweep.span(-0.3, -0.05, 'x')[1] > 0.9 && sweep.span(0, 0.2, 'x')[0] < -0.4, `across: ${sweep.span(-0.3, -0.05, 'x')} ${sweep.span(0, 0.2, 'x')}`);
  const rise = follow(2);
  assert.ok(rise.span(-0.35, -0.05, 'y')[0] < 0.5 && rise.span(0, 0.2, 'y')[1] > 2, `up off the ground: ${rise.span(-0.35, -0.05, 'y')} ${rise.span(0, 0.2, 'y')}`);
});

test('the Warrior keeps both hands on his hammer, about the middle of it, standing, running and through every blow', () => {
  const type = 'darkdwarfwarrior';
  const F = (m) => m.model.fighter;
  /** How far his left wrist is from the haft, and how far below his right fist. */
  const held = (m) => { const q = F(m).weapon.node.worldToLocal(at(F(m).handL)); return [Math.hypot(q.x, q.z), q.y]; };
  const check = (m, how) => {
    const [off, y] = held(m);
    assert.ok(off < 0.1, `${how}: his left hand is ${off} m off the haft`);
    assert.ok(y < -0.1 && y > -0.5, `${how}: and ${y} m along it`);
  };
  const m = dwarf(type, 'chase');
  run(m, 1);
  run(m, 1.5, { speed: 2.45, seen: (o) => check(o, 'running') });
  for (const kind of [0, 1, 2]) blow(type, kind, (o, s) => check(o, `blow ${kind} at ${s.toFixed(2)}`));
  // The haft from its butt to the hammer's head: his right fist is near the middle.
  const box = new THREE.Box3();
  F(m).weapon.node.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); } });
  const part = -box.min.y / (box.max.y - box.min.y);
  assert.ok(part > 0.33 && part < 0.6, `his fist is ${part} of the way up it`);
});

test('the Cannoneer fires from the hip or from his cheek, level at you, and the shot throws the mouth of it up and him back', () => {
  const type = 'darkdwarfcannoneer';
  assert.equal(strokesOf(type), 2);
  const mouths = [];
  for (const kind of [0, 1]) {
    let aim = null;
    let [high, back, still] = [0, 9, 0];
    blow(type, kind, (m, s) => {
      const { parts: p, fighter: F } = m.model;
      const way = p.gun.localToWorld(V(0, 1, 0)).sub(at(p.gun));
      const q = p.gun.worldToLocal(at(F.handL));
      assert.ok(Math.hypot(q.x, q.z) < 0.1 && q.y > 0.05 && q.y < 0.4, `shot ${kind} at ${s.toFixed(2)}: his left hand is ${q.toArray()} from his right`);
      assert.ok(way.z > 0.6, `it is pointed at you, never at him: ${way.z}`);
      if (s < -0.02) aim = [way, at(p.muzzle), at(p.head)];
      if (s < -0.5) still = at(p.muzzle).y;
      if (s > 0.02) [high, back] = [Math.max(high, way.y), Math.min(back, at(p.head).z)];
    }, SHOT);
    const [way, mouth, head] = aim;
    assert.ok(Math.abs(way.y) < 0.15 && Math.abs(way.x) < 0.2, `shot ${kind}: level, and straight at you as it goes off: ${way.toArray()}`);
    assert.ok(mouth.z > 1.1 && Math.abs(mouth.x) < 0.45, `shot ${kind}: its mouth is out in front of him: ${mouth.toArray()}`);
    assert.ok(high > 0.4, `shot ${kind}: it kicks up: ${high}`);
    assert.ok(back < head.z - 0.15, `shot ${kind}: and he goes back with it: ${head.z} to ${back}`);
    mouths.push([mouth.y, still]);
  }
  assert.ok(mouths[1][0] > mouths[0][0] + 0.3, `the second is fired from higher up: ${mouths}`);
});

test('the Hunter shoots from his cheek or from one knee, and draws the bow again with his own hand', () => {
  const type = 'darkdwarfhunter';
  assert.equal(strokesOf(type), 2);
  const mouths = [];
  for (const kind of [0, 1]) {
    let aim = null;
    const after = [];
    const look = (m, s) => {
      const { parts: p, fighter: F } = m.model;
      const way = p.gun.localToWorld(V(0, 1, 0)).sub(at(p.gun));
      const q = p.gun.worldToLocal(at(F.handL));
      const ends = [p.stringL, p.stringR].map((o) => p.gun.worldToLocal(o.localToWorld(V(0, 10 * 0.044, 0))));
      assert.ok(ends[0].distanceTo(ends[1]) < 0.01, `the two halves of the string meet: ${ends.map((v) => v.toArray())}`);
      assert.ok(Math.hypot(q.x, q.z) < 0.1, `shot ${kind} at ${s.toFixed(2)}: his left hand is ${q.toArray()} from his right`);
      assert.ok(way.z > 0.6, `it is pointed at you, never at him: ${way.z}`);
      if (s < -0.02) {
        aim = [way, at(p.muzzle), at(p.kneeR).y, at(p.gun).y];
        assert.ok(p.bolt.visible && ends[0].y < 0.15, `drawn, with a bolt on it: ${ends[0].y}`);
      }
      after.push([s, ends[0].y, q.y, p.bolt.visible]);
    };
    const m = blow(type, kind, look, SHOT);
    let s = 0.35;
    m.stateN++;
    m.applyServerAnimState('recover');
    run(m, 0.55, { seen: (o) => look(o, (s += DT)) });
    const [way, mouth, knee, high] = aim;
    assert.ok(Math.abs(way.y) < 0.15 && Math.abs(way.x) < 0.25, `shot ${kind}: level, and straight at you as it leaves: ${way.toArray()}`);
    assert.ok(mouth.z > 1 && Math.abs(mouth.x) < 0.45, `shot ${kind}: the bolt's head is out in front of him: ${mouth.toArray()}`);
    const loosed = after.filter(([t]) => t > 0.05 && t < 0.28);
    assert.ok(loosed.length > 8 && loosed.every(([, y, , bolt]) => y > 0.5 && !bolt), `shot ${kind}: the string leaps forward and the bolt is gone`);
    const haul = after.filter(([t]) => t > 0.46 && t < 0.64);
    assert.ok(haul.length > 6 && haul.every(([, y, hand]) => Math.abs(y - hand) < 0.12), `shot ${kind}: his hand is on the string as it comes back: ${haul.map(([t, y, h]) => `${t.toFixed(2)} ${y.toFixed(2)} ${h.toFixed(2)}`)}`);
    const [, y, , bolt] = after.at(-1);
    assert.ok(bolt && y < 0.15, `shot ${kind}: drawn again, another bolt on it`);
    mouths.push([high, knee]);
  }
  assert.ok(mouths[0][0] > mouths[1][0] + 0.2, `the second is lower: ${mouths}`);
  assert.ok(mouths[1][1] < 0.3, `and he is on his knee for it: ${mouths}`);
});

test('a beard hangs down over the breastplate and never goes into it', () => {
  for (const type of Object.keys(LOOKS)) {
    const m = dwarf(type, 'idle');
    let least = 9;
    const seen = ({ model: { parts: p } }) => { least = Math.min(least, -(p.head.rotation.x + p.jaw.rotation.x + p.beard.rotation.x)); };
    run(m, 20, { seen });
    m.applyServerAnimState('chase');
    run(m, 2, { speed: 2.4, seen });
    for (let kind = 0; kind < strokesOf(type); kind++) blow(type, kind, seen, LOOKS[type].shot ? SHOT : {});
    assert.ok(least > -0.05, `${type}: it swings ${-least} into his chest`);
  }
});

test('struck down he goes full length, what he held rings beside him, and the light goes out of him', () => {
  for (const type of Object.keys(LOOKS)) for (const side of [1, -1]) {
    const m = dwarf(type, 'chase');
    run(m, 0.5);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    run(m, 1.9);
    const p = m.model.parts;
    for (const k of ['head', 'body', 'hip', 'kneeL', 'kneeR']) assert.ok(at(p[k]).y - m.y < 0.6, `${type}: his ${k} is on the ground (${at(p[k]).y - m.y})`);
    const low = new THREE.Box3().setFromObject(m.obj, true).min.y - m.y;
    assert.ok(low > -0.12, `${type}: nothing of him goes into it: ${low}`);
    // A cannon is thicker through than a hammer: lying down, neither stands higher than that.
    const top = new THREE.Box3().setFromObject(p.gun || p.hand, true).max.y - m.y;
    assert.ok(top < (LOOKS[type].thick ?? 0.55), `what he held lies flat: ${top}`);
    assert.ok(light(m) < 0.3, `${type}: ${light(m)}`);
  }
});
