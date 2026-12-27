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
/** A dwarf of the Delve as World 1 drives him, with nothing round him but flat ground and a hunter. `fx` hears what he throws up. */
function dwarf(type, state = 'idle', fx = quiet()) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx, vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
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
function blow(type, kind, seen, { wind = 0.55, fx } = {}) {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  const m = dwarf(type, 'chase', fx);
  run(m, 1);
  let s = -wind;
  const each = () => seen(m, (s += DT));
  m.stateN = n;
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, wind, { seen: each });
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.35, { seen: each });
  return m;
}

const LOOKS = {
  darkdwarfaxe: { tris: [55000, 85000], tall: [1.95, 2.45], wide: 0.75, own: ['skirts', 'beard', 'capL', 'capR', 'jaw', 'hand'], lit: ['head', 'body', 'beard', 'capL', 'hand'] },
};

test('each dwarf of the Delve is a body of his own, carved once and lit by himself, half as broad as he is tall', () => {
  for (const [type, L] of Object.entries(LOOKS)) {
    const a = MONSTER_BUILDERS[type]();
    const b = MONSTER_BUILDERS[type]();
    const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
    assert.ok(tris > L.tris[0] && tris < L.tris[1], `${type}: ${tris} triangles`);
    const box = new THREE.Box3().setFromObject(a.root, true);
    assert.ok(box.max.y > L.tall[0] && box.max.y < L.tall[1], `${type} stands ${box.max.y} m tall`);
    const wide = at(a.parts.capR).x - at(a.parts.capL).x;
    assert.ok(wide > L.wide, `${type}: ${wide} m from shoulder to shoulder`);
    for (const k of L.own) assert.ok(a.parts[k], `${type}: ${k}`);
    for (const k of L.lit) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `${type}: light in his ${k}`);
    assert.notEqual(a.fire, b.fire, 'each shines by himself');
    assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
    assert.equal(meshes(a.parts.head)[0].geometry, meshes(b.parts.head)[0].geometry, 'they share the carving');
    assert.ok(!JOINT_TYPES.includes(type), 'his wrists and ankles are his own');
  }
});

test('the plate on the Ironbreaker’s left shoulder is as big as a shield, and nothing like the right one', () => {
  const { parts: p } = MONSTER_BUILDERS.darkdwarfaxe();
  const [l, r] = [p.capL, p.capR].map((o) => new THREE.Box3().setFromObject(o, true).getSize(V()));
  assert.ok(l.y > 0.6 && l.y > r.y * 1.1, `${l.y} m from top to bottom, against ${r.y}`);
  assert.ok(l.z > r.z * 1.15, `${l.z} m from front to back, against ${r.z}`);
});

test('the Ironbreaker hews across, brings it straight down with both hands, or comes through you behind his plate', () => {
  const type = 'darkdwarfaxe';
  assert.equal(strokesOf(type), 3);
  /** Where something of his goes: [least, most] between two moments. */
  const follow = (kind, where) => {
    const track = [];
    blow(type, kind, (o, s) => track.push([s, where(o), light(o), at(o.model.fighter.handL)]));
    const span = (from, to, k) => { const v = track.filter(([s]) => s >= from && s <= to).map(([, p]) => p[k]); return [Math.min(...v), Math.max(...v)]; };
    return { track, span, glow: Math.max(...track.map(([, , g]) => g)) - track[0][2] };
  };
  const head = (o) => o.model.parts.hand.localToWorld(V(0, (o.model.edge[0] + o.model.edge[1]) / 2, 0));
  const across = follow(0, head);
  assert.ok(across.span(-0.3, -0.05, 'x')[1] > 0.9 && across.span(0, 0.2, 'x')[0] < -0.4, `across: ${across.span(-0.3, -0.05, 'x')} ${across.span(0, 0.2, 'x')}`);
  assert.ok(across.glow > 0.2, `the edge blazes as he gathers: ${across.glow}`);
  // The lowest of the axe, for how deep it bites.
  const bite = [];
  const down = follow(1, (o) => { bite.push(new THREE.Box3().setFromObject(o.model.parts.hand, true).min.y); return head(o); });
  assert.ok(down.span(-0.3, -0.05, 'y')[1] > 2, `up over him: ${down.span(-0.3, -0.05, 'y')}`);
  assert.ok(Math.min(...bite) < 0.05 && Math.min(...bite) > -0.05 && down.span(0, 0.15, 'z')[1] > 1.4, `and into the ground before him: ${Math.min(...bite)} ${down.span(0, 0.15, 'z')}`);
  const plate = follow(2, (o) => at(o.model.parts.capL));
  const [from, to] = [plate.span(-0.25, -0.15, 'z')[0], plate.span(0, 0.2, 'z')[1]];
  assert.ok(to > from + 0.25, `the plate comes at you: ${from} to ${to}`);
  const m = blow(type, 2, () => {});
  const p = m.model.parts;
  assert.ok(at(p.capL).z > at(p.capR).z + 0.45 && at(p.capL).z > at(p.head).z, 'his plate first, his head behind it');
  assert.ok(head(m).z < at(p.capL).z - 0.4, 'and the axe last of all');
});

test('both his hands are on the haft as it comes down, and only one of them otherwise', () => {
  const type = 'darkdwarfaxe';
  const off = (m) => { const F = m.model.fighter; const q = F.weapon.node.worldToLocal(at(F.handL)); return Math.hypot(q.x, q.z); };
  blow(type, 1, (m, s) => { if (s > -0.2 && s < 0.25) assert.ok(off(m) < 0.12, `at ${s.toFixed(2)} his left hand is ${off(m)} m off the haft`); });
  const m = dwarf(type, 'chase');
  run(m, 1.5);
  assert.ok(off(m) > 0.4, `${off(m)}`);
});

test('the axe strikes fire out of the ground, once, and a charge knocks it off the plate', () => {
  for (const kind of [1, 2]) {
    const seen = [];
    const fx = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : (...a) => { if (k === 'burst') seen.push(a); return { mesh: new THREE.Object3D() }; }) });
    const m = blow('darkdwarfaxe', kind, () => {}, { fx });
    assert.equal(seen.length, 1, `blow ${kind}: ${seen.length}`);
    const [x, y, z] = seen[0];
    if (kind === 1) assert.ok(y < 0.3 && z > 0.9 && Math.abs(x) < 0.6, `on the ground before him: ${x} ${y} ${z}`);
    else assert.ok(V(x, y, z).distanceTo(at(m.model.parts.capL)) < 0.7, `from his plate: ${x} ${y} ${z}`);
  }
});

test('a beard hangs down over the breastplate and never goes into it', () => {
  for (const type of Object.keys(LOOKS)) {
    const m = dwarf(type, 'idle');
    let least = 9;
    const seen = ({ model: { parts: p } }) => { least = Math.min(least, -(p.head.rotation.x + p.jaw.rotation.x + p.beard.rotation.x)); };
    run(m, 20, { seen });
    m.applyServerAnimState('chase');
    run(m, 2, { speed: 2.4, seen });
    for (let kind = 0; kind < strokesOf(type); kind++) blow(type, kind, seen);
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
    for (const k of ['head', 'body', 'hip', 'kneeL', 'kneeR']) assert.ok(at(p[k]).y - m.y < 0.75, `${type}: his ${k} is on the ground (${at(p[k]).y - m.y})`);
    const low = new THREE.Box3().setFromObject(m.obj, true).min.y - m.y;
    assert.ok(low > -0.12, `${type}: nothing of him goes into it: ${low}`);
    const top = new THREE.Box3().setFromObject(p.hand, true).max.y - m.y;
    assert.ok(top < 0.55, `what he held lies flat: ${top}`);
    assert.ok(light(m) < 0.3, `${type}: ${light(m)}`);
  }
});
