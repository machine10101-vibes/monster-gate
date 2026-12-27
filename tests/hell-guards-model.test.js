import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

// The knights of the Throne of Hellspire who have bodies of their own.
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
const box = (o) => new THREE.Box3().setFromObject(o, true);
const tris = (o) => meshes(o).reduce((n, m) => n + m.geometry.index.count / 3, 0);
/** Which of a type's strokes falls to its nth blow, and the first blow after the second that is stroke `kind`. */
const nth = (type, kind) => {
  let n = 2;
  while (strokeOf({ type, serverId: 'm1', blow: { n } }, strokesOf(type)) !== kind) n++;
  return n;
};
/** He hunts, then strikes stroke `kind` as World 1 tells it; `seen` is called on every frame of it. */
function blow(type, kind, seen) {
  const m = guard(type, 'chase');
  run(m, 1);
  const before = light(m);
  m.stateN = nth(type, kind);
  m.applyServerAnimState('windup');
  assert.equal(m.state, serverAnimState(type, 'windup', kind));
  run(m, 0.55, seen);
  assert.ok(light(m) > before + 0.3, `he burns higher: ${before} to ${light(m)}`);
  m.stateN++;
  m.applyServerAnimState('attack');
  run(m, 0.3, seen);
  return m;
}

/* ------------------------------------------------------------ the Throneguard ------------------------------------------------------------ */

const GUARD = 'demonthroneguard';
/** The tips of his two horns. */
const horns = (m) => [-1, 1].map((s) => m.model.parts.head.localToWorld(V(s * 10.5 * 0.0615, 19.2 * 0.0615, 5 * 0.0615)));

test('the Throneguard of Hellspire is a bull in iron with a furnace in him, a cape, and a skull on his shield', () => {
  const a = MONSTER_BUILDERS[GUARD]();
  const b = MONSTER_BUILDERS[GUARD]();
  // Eleven of them hold the halls.
  assert.ok(tris(a.root) > 70000 && tris(a.root) < 108000, `triangles ${tris(a.root)}`);
  a.root.updateMatrixWorld(true);
  assert.ok(box(a.root).max.y > 3.4 && box(a.root).max.y < 3.9, `as tall as he was, horns and all: ${box(a.root).max.y}`);
  const [l, r] = horns({ model: a });
  assert.ok(l.distanceTo(r) > 1.2, 'horns as broad as his shoulders');
  for (const k of ['cape', 'skirts', 'shield', 'sword', 'capL', 'capR', 'tasL', 'tasR']) assert.ok(a.parts[k], k);
  for (const k of ['head', 'body', 'hand', 'shield']) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `fire in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each burns by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  assert.ok(!JOINT_TYPES.includes(GUARD), 'his wrists and ankles are his own');
});

test('he stands with the edge of his cleaver before him, and paws the ground', () => {
  const m = guard(GUARD);
  run(m, 2);
  const node = m.model.fighter.weapon.node;
  let [back, up] = [9, 0];
  run(m, 40, () => {
    const edge = V(0, 0, 1).transformDirection(node.matrixWorld);
    assert.ok(edge.z > 0.3 && edge.y < 0, `the edge is to the front, and down: ${edge.toArray()}`);
    const f = at(m.model.parts.footR);
    [back, up] = [Math.min(back, f.z), Math.max(up, f.y)];
  });
  const f = at(m.model.parts.footR);
  assert.ok(back < f.z - 0.12 || up > f.y + 0.05, `his hoof goes back and forth: ${back} of ${f.z}, ${up} of ${f.y}`);
});

test('three blows: he hews from far behind him right across, comes up with the blade from the floor, and tosses his horns', () => {
  assert.equal(strokesOf(GUARD), 3);
  const watch = (f) => {
    const o = { x: [9, -9], y: [9, -9], z: [9, -9] };
    return [o, (m) => { for (const p of [f(m)].flat()) for (const k of 'xyz') o[k] = [Math.min(o[k][0], p[k]), Math.max(o[k][1], p[k])]; }];
  };
  const [hew, a] = watch(head);
  blow(GUARD, 0, a);
  assert.ok(hew.x[1] > 1.5 && hew.x[0] < -0.8 && hew.z[0] < -1 && hew.z[1] > 1.8 && hew.y[0] > 0.8, `right round him, level: ${JSON.stringify(hew)}`);
  const [rise, b] = watch(head);
  blow(GUARD, 1, b);
  assert.ok(rise.y[0] < 0.9 && rise.y[1] > 3.3 && rise.z[1] > 1.6, `from low to over his shoulder: ${JSON.stringify(rise)}`);
  const [gore, c] = watch(horns);
  const m = blow(GUARD, 2, c);
  assert.ok(gore.y[0] < 2.8 && gore.y[1] > gore.y[0] + 0.7 && gore.z[1] > 1.6, `his horns go down, forward and up: ${JSON.stringify(gore)}`);
  assert.ok(at(m.model.parts.shield).x < -0.9, `the shield is out of the way: ${at(m.model.parts.shield).x}`);
});

test('struck down his fire roars up and goes out as he kneels, and he goes over on his face', () => {
  for (const side of [1, -1]) {
    const m = guard(GUARD, 'chase');
    run(m, 0.5);
    slay(m, side);
    const p = m.model.parts;
    run(m, 0.4);
    assert.ok(light(m) > 1.5, `the fire leaps up: ${light(m)}`);
    run(m, 0.5);
    for (const k of ['L', 'R']) assert.ok(at(p[`knee${k}`]).y < 0.5 && at(p[`foot${k}`]).z < at(p[`knee${k}`]).z - 0.4, `he is on his knees: ${at(p[`knee${k}`]).toArray()}`);
    assert.ok(horns(m).every((h) => h.z > 0.9), 'his horns sink before him');
    run(m, 1.4);
    assert.ok(light(m) < 0.05, `it is out: ${light(m)}`);
    for (const k of ['shield', 'hand', 'head']) assert.equal(p[k].parent, m.obj, `the ${k} has come off him`);
    for (const k of ['body', 'armL', 'legR', 'capR', 'cape']) assert.notEqual(p[k].parent, m.obj, `his ${k} is still on him`);
    assert.ok(at(p.capL).z > at(p.footL).z + 1.5, 'he fell forward');
    for (const k of ['head', 'body', 'hip', 'hand', 'shield']) assert.ok(box(p[k]).min.y > -0.15 && at(p[k]).y - m.y < 1, `his ${k} lies on the ground: ${box(p[k]).min.y}, ${at(p[k]).y}`);
  }
});

/* ------------------------------------------------------------- the Hellcaster ------------------------------------------------------------- */

const CASTER = 'demonhellcaster';
const coalSize = (m) => m.model.parts.coal.scale.x;

test('the Hellcaster is a robed priest with fire on his staff, between his horns, and in the coal over his open hand', () => {
  const a = MONSTER_BUILDERS[CASTER]();
  const b = MONSTER_BUILDERS[CASTER]();
  assert.ok(tris(a.root) > 65000 && tris(a.root) < 98000, `triangles ${tris(a.root)}`);
  a.root.updateMatrixWorld(true);
  const p = a.parts;
  assert.ok(box(p.skirts).min.y > 0 && box(p.skirts).min.y < 0.2, `the robe comes to the ground: ${box(p.skirts).min.y}`);
  assert.ok(at(p.coal).distanceTo(at(p.handL)) < 0.5 && at(p.coal).y > at(p.handL).y, 'the coal floats over the left hand');
  assert.ok(at(p.brand).y > 3 && at(p.wick).y > 3 && box(p.hand).min.y > 0.01, 'the staff stands beside him, clear of the ground, its fire over his head');
  for (const o of [p.brand, p.wick]) assert.ok(meshes(o).every((m) => m.material === a.flameFire), 'lit by their own fire');
  assert.ok(meshes(p.lump).some((m) => m.material === a.flameFire) && meshes(p.lump).some((m) => m.material === a.mat), 'and the coal has a black crust on it');
  for (const three of [p.brands, p.wicks]) assert.equal(three.filter((o) => o.visible).length, 1, 'one flame of the three at a time');
  assert.equal(a.focus, p.coal);
  assert.notEqual(a.flameFire, b.flameFire);
  assert.notEqual(a.fire, b.fire);
  assert.ok(!JOINT_TYPES.includes(CASTER));
});

test('his fires burn: each flame gives way to the next, and they stand up straight however he bends', () => {
  const m = guard(CASTER, 'chase');
  const p = m.model.parts;
  const seen = new Set();
  run(m, 1.5, () => {
    seen.add(p.brands.findIndex((o) => o.visible));
    for (const o of [p.brand, p.wick]) assert.ok(V(0, 1, 0).transformDirection(o.matrixWorld).y > 0.8, `upright: ${V(0, 1, 0).transformDirection(o.matrixWorld).y}`);
  });
  assert.equal(seen.size, 3);
});

test('to throw, the fire on the staff leaps up and the coal is lifted, swelling, high over his head; it leaves from there, and another kindles', () => {
  assert.equal(strokesOf(CASTER), 1);
  assert.equal(serverAnimState(CASTER, 'windup'), 'wind');
  const m = guard(CASTER, 'chase');
  const p = m.model.parts;
  run(m, 1);
  const [size, high, fire] = [coalSize(m), at(p.coal).y, p.brand.scale.y];
  m.stateN = 4;
  m.applyServerAnimState('windup');
  let [leap, top] = [0, 0];
  run(m, 0.76, () => { [leap, top] = [Math.max(leap, p.brand.scale.y), Math.max(top, at(p.coal).y)]; });
  assert.ok(leap > fire * 1.4, `the fire on the staff leaps: ${fire} to ${leap}`);
  assert.ok(coalSize(m) > size * 1.5, `the coal swells: ${size} to ${coalSize(m)}`);
  assert.ok(top > high + 1.2 && top > 3.2, `lifted high: ${high} to ${top}`);
  let shot = null;
  m.game.spawnProjectile = (s) => { shot = { ...s, coal: at(p.coal) }; };
  m.serverAim = [m.x, 1, m.z + 8];
  m.stateN++;
  m.applyServerAnimState('attack');
  assert.ok(shot && shot.kind === 'hellbolt' && V(shot.x, shot.y, shot.z).distanceTo(shot.coal) < 0.05, 'the bolt starts where the coal is');
  run(m, 0.14);
  assert.ok(at(p.handL).z > 1 && at(p.handL).y < 2, `his arm has come over and down: ${at(p.handL).toArray()}`);
  assert.ok(!p.coal.visible, 'his hand is empty');
  run(m, 0.3);
  m.stateN++;
  m.applyServerAnimState('chase');
  run(m, 2.4);
  assert.ok(p.coal.visible && coalSize(m) > size * 0.85, `another kindles: ${coalSize(m)}`);
});

test('struck down every fire on him roars up and goes out, and the robes fall in empty behind the hood', () => {
  for (const side of [1, -1]) {
    const m = guard(CASTER, 'chase');
    run(m, 0.5);
    slay(m, side);
    const p = m.model.parts;
    const [fire, hip] = [p.brand.scale.y, at(p.hip).y];
    run(m, 0.36);
    assert.ok(p.brand.scale.y > fire * 1.5 && light(m) > 1.4, `they roar up: ${fire} to ${p.brand.scale.y}, ${light(m)}`);
    run(m, 2);
    assert.ok(light(m) < 0.05 && !p.brand.visible && !p.wick.visible && m.model.flameFire.color.g < 0.05, 'and are out');
    assert.ok(at(p.hip).y < hip * 0.4 && box(p.body).max.y < 1.3, `nothing holds the robes up: ${at(p.hip).y}, ${box(p.body).max.y}`);
    assert.equal(p.head.parent, m.obj);
    assert.equal(p.hand.parent, m.obj);
    assert.ok(V(0, 1, 0).transformDirection(p.head.matrixWorld).y > 0.95, 'the hood sits upright on the floor');
    assert.ok(at(p.head).z > at(p.body).z + 0.8, `clear in front of the robes: ${at(p.head).z}, ${at(p.body).z}`);
    for (const k of ['head', 'body', 'hip', 'hand', 'coal']) assert.ok(box(p[k]).min.y > -0.15 && at(p[k]).y - m.y < 1, `the ${k} lies on the ground: ${box(p[k]).min.y}`);
  }
});

/* --------------------------------------------------------------- Malgrath --------------------------------------------------------------- */

const MARSHAL = 'hellmarshal';
const U = 0.0615;
const tip = (m) => m.model.parts.hand.localToWorld(V(0, 44 * U, 0));
/** The point of the Fang, whose blade is below his fist and curved to the front. */
const point = (m) => m.model.parts.shield.localToWorld(V(0, -17.5 * U, 7 * U));
const brow = (m) => m.model.parts.head.localToWorld(V(0, 8 * U, 5 * U));

test('Malgrath is a ram in black iron under a burning crown, in a mask of the man he was, with the Fang at his belt', () => {
  const a = MONSTER_BUILDERS[MARSHAL]();
  const b = MONSTER_BUILDERS[MARSHAL]();
  assert.ok(tris(a.root) > 90000 && tris(a.root) < 130000, `triangles ${tris(a.root)}`);
  a.root.updateMatrixWorld(true);
  const p = a.parts;
  assert.ok(box(p.face).max.z > box(p.capR).getCenter(V()).z && box(p.face).min.y > 1.8, 'the mask is before his face, its beard on his breast');
  assert.equal(p.crowns.filter((o) => o.visible).length, 1, 'one flame of the three at a time');
  assert.ok(box(p.crown).max.y > 3.6 && box(p.crown).max.y > at(p.head).y + 1, `the fire stands over the crown: ${box(p.crown).max.y}`);
  assert.ok(meshes(p.crown).every((m) => m.material === a.fire), 'and is his own');
  assert.ok(p.worn.visible && !p.shield.visible, 'the Fang is at his belt');
  assert.ok(at(p.handL).distanceTo(at(p.worn)) < 0.16, `his hand is on the hilt of it: ${at(p.handL).distanceTo(at(p.worn))}`);
  assert.notEqual(a.fire, b.fire);
  assert.ok(!JOINT_TYPES.includes(MARSHAL));
});

test('he draws the Fang when somebody comes for him, and puts it back when they have gone', () => {
  const m = guard(MARSHAL);
  const p = m.model.parts;
  run(m, 1);
  assert.ok(p.worn.visible && !p.shield.visible);
  const calm = p.crown.scale.y;
  m.applyServerAnimState('chase');
  let jump = 0;
  let was = null;
  run(m, 1.2, () => {
    // It goes from the belt to his hand where the one is over the other.
    if (was === false && p.shield.visible) jump = at(p.shield).distanceTo(at(p.worn));
    was = p.shield.visible;
  });
  assert.ok(p.shield.visible && !p.worn.visible, 'it is in his hand');
  assert.ok(jump > 0 && jump < 0.4, `out of the sheath: ${jump}`);
  assert.ok(point(m).z > at(p.shield).z + 0.6 && point(m).y > at(p.shield).y, `its point is toward them: ${point(m).toArray()}`);
  assert.ok(p.crown.scale.y > calm * 1.1, 'his crown burns higher');
  m.applyServerAnimState('idle');
  run(m, 1.5);
  assert.ok(p.worn.visible && !p.shield.visible, 'and it is back at his belt');
});

test('Malgrath has three blows: the waved sword from over his head, sword and Fang shut from either side, and his brow', () => {
  assert.equal(strokesOf(MARSHAL), 3);
  let top = 0;
  const cleave = blow(MARSHAL, 0, (m) => { top = Math.max(top, tip(m).y); });
  assert.ok(top > 4.4 * 1.3 && tip(cleave).y < top - 4 && tip(cleave).z > 2.5, `down from over his head: ${top} to ${tip(cleave).toArray()}`);
  let wide = 0;
  const reap = blow(MARSHAL, 1, (m) => { wide = Math.max(wide, tip(m).x - point(m).x); });
  assert.ok(wide > 5 && tip(reap).x < point(reap).x && tip(reap).z > 1 && point(reap).z > 1, `they cross before him: ${wide}, ${tip(reap).x} and ${point(reap).x}`);
  let back = 9;
  const butt = blow(MARSHAL, 2, (m) => { back = Math.min(back, brow(m).z); });
  assert.ok(brow(butt).z - back > 1.8 && brow(butt).z > 1.8, `his brow comes from ${back} to ${brow(butt).z}`);
  assert.ok(tip(butt).z < at(butt.model.parts.hand).z, 'his sword is out of the way of it');
});

test('struck down he will not kneel: he stands up again, the fire goes out, his face falls off, and he goes over backward', () => {
  for (const side of [1, -1]) {
    const m = guard(MARSHAL, 'chase');
    run(m, 1);
    const p = m.model.parts;
    const [tall, fire] = [at(p.head).y, p.crown.scale.y];
    slay(m, side);
    let low = 9;
    run(m, 0.5, () => { low = Math.min(low, at(p.head).y); });
    assert.ok(low < tall - 0.25, `his legs give: ${tall} to ${low}`);
    run(m, 0.42);
    assert.ok(at(p.head).y > tall && light(m) > 1.4 && p.crown.scale.y > fire * 1.6, `he stands up again and blazes: ${at(p.head).y}, ${light(m)}, ${p.crown.scale.y}`);
    run(m, 0.36);
    assert.ok(at(p.head).y > tall && light(m) < 0.05 && !p.crown.visible, 'and is out, still on his feet');
    assert.equal(p.face.parent, m.obj, 'the face has come off him');
    run(m, 1.1);
    assert.ok(box(p.body).max.y < 2.3 && at(p.head).z < -2, `he lies on his back behind where he stood: ${box(p.body).max.y}, ${at(p.head).z}`);
    assert.ok(V(0, 0, 1).transformDirection(p.body.matrixWorld).y > 0.9, 'face up');
    assert.ok(V(0, 0, 1).transformDirection(p.face.matrixWorld).y > 0.9 && at(p.face).z > 0, 'and so does the mask, at his feet');
    for (const k of ['head', 'body', 'hip', 'hand', 'shield', 'face', 'cape', 'elbowL', 'elbowR']) assert.ok(box(p[k]).min.y > -0.3 && at(p[k]).y - m.y < 1.1, `the ${k} lies on the ground: ${box(p[k]).min.y}, ${at(p[k]).y}`);
  }
});
