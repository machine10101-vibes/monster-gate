import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { serverAnimState, strokesOf } from '../src/entities/serverAnim.js';
import { strokeOf } from '../src/entities/blow.js';

// The knights of the Throne of Dawnspire who have bodies of their own.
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

test('the Throneguard has a suit of feathered plate of his own, a cape, a crest and a sun in his glaive', () => {
  const a = MONSTER_BUILDERS.holythroneguard();
  const b = MONSTER_BUILDERS.holythroneguard();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  // Four of them hold a hall together.
  assert.ok(tris > 60000 && tris < 102000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const crest = new THREE.Box3().setFromObject(a.parts.head, true).max.y;
  assert.ok(crest > 3.3 && crest < 4, `as tall as he was, crest and all: ${crest}`);
  for (const k of ['cape', 'tail', 'tassel', 'skirts', 'capL', 'capR', 'tasL', 'tasR']) assert.ok(a.parts[k], k);
  for (const k of ['head', 'body', 'hand', 'capL']) assert.ok(meshes(a.parts[k]).some((m) => m.material === a.fire), `light in his ${k}`);
  assert.notEqual(a.fire, b.fire, 'each shines by himself');
  assert.notEqual(a.mat, b.mat, 'and is lit by himself when struck');
  assert.ok(!JOINT_TYPES.includes('holythroneguard'), 'his wrists and ankles are his own');
});

test('he stands at attention with the glaive in one fist, and takes it in both to fight', () => {
  const L = V();
  const off = (m) => {
    m.model.parts.hand.worldToLocal(m.model.fighter.handL.localToWorld(L.set(0, 0, 0)));
    return Math.hypot(L.x, L.z);
  };
  const m = guard('holythroneguard');
  run(m, 2);
  assert.ok(off(m) > 0.4, 'his left hand is at his side');
  assert.ok(Math.abs(at(m.model.parts.footL).z - at(m.model.parts.footR).z) < 0.12, 'his heels are together');
  for (const state of ['chase', 'windup', 'attack']) {
    const f = guard('holythroneguard', 'chase');
    run(f, 0.8);
    f.stateN++;
    f.applyServerAnimState(state);
    run(f, 0.3);
    run(f, 0.3, () => assert.ok(off(f) < 0.22, `${state}: his left hand is ${off(f)} m from the haft`));
  }
});

test('three blows: he swings the glaive round him, runs it through, and brings it over; the sun in it blazes as each gathers', () => {
  const type = 'holythroneguard';
  assert.equal(strokesOf(type), 3);
  const way = (n) => strokeOf({ type, serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = guard(type, 'chase');
    run(m, 1);
    const before = light(m);
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState(type, 'windup', kind));
    const out = { side: [9, -9], far: 0, low: 9, high: 0 };
    const watch = () => {
      const h = head(m);
      out.far = Math.max(out.far, h.z);
      out.low = Math.min(out.low, h.y);
      out.high = Math.max(out.high, h.y);
      out.side = [Math.min(out.side[0], h.x), Math.max(out.side[1], h.x)];
    };
    run(m, 0.55, watch);
    assert.ok(light(m) > before + 0.3, `it burns brighter: ${before} to ${light(m)}`);
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.3, watch);
    return out;
  };
  const sweep = blow(0);
  assert.ok(sweep.side[1] > 1.4 && sweep.side[0] < -0.4 && sweep.far > 1.7 && sweep.low > 0.8, `round him, level: ${JSON.stringify(sweep)}`);
  const thrust = blow(1);
  assert.ok(thrust.far > 2.7 && thrust.high < 2.6 && thrust.low > 1.2 && thrust.side[1] < 1, `straight out before him: ${JSON.stringify(thrust)}`);
  const smash = blow(2);
  assert.ok(smash.high > 3.4 && smash.low < 1.1 && smash.far > 1.8, `over his head and down: ${JSON.stringify(smash)}`);
});

test('struck down he grounds the glaive and stands to attention while the light goes out of him, then falls whole on his back', () => {
  for (const side of [1, -1]) {
    const m = guard('holythroneguard', 'chase');
    run(m, 0.5);
    slay(m, side);
    const p = m.model.parts;
    run(m, 0.55);
    assert.ok(light(m) > 1.2, `the light leaps up: ${light(m)}`);
    run(m, 0.45);
    assert.ok(V(0, 1, 0).transformDirection(p.hand.matrixWorld).y > 0.97, 'the glaive stands up');
    assert.ok(Math.abs(new THREE.Box3().setFromObject(p.hand, true).min.y - m.y) < 0.12, 'on its butt on the ground');
    assert.ok(at(p.head).y > 2.3, 'and he with it');
    run(m, 1.6);
    assert.ok(light(m) < 0.4, `it is nearly out: ${light(m)}`);
    for (const k of ['head', 'body', 'armL', 'legR', 'capR', 'cape']) assert.notEqual(p[k].parent, m.obj, `his ${k} is still on him`);
    assert.equal(p.hand.parent, m.obj, 'the glaive is out of his hand');
    assert.ok(at(p.head).z < at(p.footL).z - 1.5, 'he fell backward');
    for (const k of ['head', 'body', 'hip', 'hand']) assert.ok(new THREE.Box3().setFromObject(p[k], true).min.y > -0.15 && at(p[k]).y - m.y < 1, `his ${k} lies on the ground`);
  }
});

/* ------------------------------------------------------------ the Lightbearer ------------------------------------------------------------ */

const sunSize = (m) => m.model.parts.sun.scale.x;
const box = (o) => new THREE.Box3().setFromObject(o, true);

test('the Lightbearer is a robed figure with a halo of its own, a sun in the rings of the staff and a light over the open hand', () => {
  const a = MONSTER_BUILDERS.holylightbearer();
  const b = MONSTER_BUILDERS.holylightbearer();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  assert.ok(tris > 60000 && tris < 95000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const p = a.parts;
  assert.ok(box(p.skirts).min.y > 0 && box(p.skirts).min.y < 0.2, `the robe comes to the ground: ${box(p.skirts).min.y}`);
  assert.ok(at(p.halo).z < at(p.head).z - 0.2 && Math.abs(at(p.halo).y - box(p.head).getCenter(V()).y) < 0.35, 'the halo stands behind the hood');
  assert.ok(at(p.mote).distanceTo(at(p.handL)) < 0.45 && at(p.mote).y > at(p.handL).y, 'the light floats over the left hand');
  assert.ok(at(p.sun).y > box(p.head).max.y - 0.3, 'and the sun is as high as the head');
  assert.ok(box(p.hand).min.y > 0.02, 'the staff is off the ground');
  for (const o of [p.sun, p.mote]) assert.ok(meshes(o).every((m) => m.material === a.sunFire), 'lit by their own fire');
  assert.notEqual(a.sunFire, b.sunFire);
  assert.notEqual(a.fire, b.fire);
  assert.ok(!JOINT_TYPES.includes('holylightbearer'));
});

test('to throw, the light in the hand goes up into the sun, the sun swells high over the hood, and it leaves from the middle of it', () => {
  const type = 'holylightbearer';
  assert.equal(strokesOf(type), 1);
  assert.equal(serverAnimState(type, 'windup'), 'wind');
  const m = guard(type, 'chase');
  const p = m.model.parts;
  run(m, 1);
  const [size, high] = [sunSize(m), at(p.sun).y];
  m.stateN = 4;
  m.applyServerAnimState('windup');
  run(m, 0.3);
  assert.ok(p.mote.visible && at(p.mote).y > at(p.handL).y + 0.3, 'it leaves the hand');
  let [most, top] = [0, 0];
  run(m, 0.46, () => { most = Math.max(most, sunSize(m)); top = Math.max(top, at(p.sun).y); });
  assert.ok(most > size * 1.35, `the sun swells: ${size} to ${most}`);
  assert.ok(top > high + 0.5, `held up high: ${high} to ${top}`);
  assert.ok(at(p.mote).distanceTo(at(p.sun)) < 0.2 || !p.mote.visible, 'and has taken the light in');
  let shot = null;
  m.game.spawnProjectile = (s) => { shot = { ...s, sun: at(p.sun) }; };
  m.serverAim = [m.x, 1, m.z + 8];
  m.stateN++;
  m.applyServerAnimState('attack');
  assert.ok(shot && shot.kind === 'lightbolt' && V(shot.x, shot.y, shot.z).distanceTo(shot.sun) < 0.05, 'the bolt starts in the sun');
  run(m, 0.12);
  assert.ok(at(p.sun).z > 1.7 && at(p.sun).y < high, `the staff is levelled down the line: ${at(p.sun).toArray()}`);
  assert.ok(sunSize(m) < size * 0.6 && !p.mote.visible, 'and there is little left of the sun');
  run(m, 0.2);
  m.stateN++;
  m.applyServerAnimState('chase');
  run(m, 2.4);
  assert.ok(sunSize(m) > size * 0.85 && p.mote.visible, 'it kindles again');
});

test('struck down the Lightbearer kneels and looks up as the sun goes home, and lies with the halo and the staff on the floor', () => {
  for (const side of [1, -1]) {
    const m = guard('holylightbearer', 'chase');
    run(m, 0.5);
    slay(m, side);
    const p = m.model.parts;
    const [high, hip] = [at(p.sun).y, at(p.hip).y];
    run(m, 0.95);
    assert.ok(p.sun.visible && at(p.sun).y > high + 0.3, `the sun rises: ${high} to ${at(p.sun).y}`);
    assert.ok(at(p.hip).y < hip - 0.3, `on their knees: ${hip} to ${at(p.hip).y}`);
    assert.ok(V(0, 0, 1).transformDirection(p.head.matrixWorld).y > 0.2, 'looking up after it');
    run(m, 1.7);
    assert.ok(!p.sun.visible && !p.mote.visible, 'it is gone');
    assert.ok(light(m) < 0.4, `and the light in them with it: ${light(m)}`);
    for (const k of ['head', 'body', 'hip', 'hand', 'halo']) assert.ok(box(p[k]).min.y > -0.15 && at(p[k]).y - m.y < 1, `the ${k} lies on the ground: ${box(p[k]).min.y}`);
    assert.ok(box(p.halo).max.y < 0.4, `the halo lies flat: ${box(p.halo).max.y}`);
    for (const o of p.ribbons) assert.ok(box(o).min.y > -0.1, `the ribbons lie along the floor: ${box(o).min.y}`);
    assert.equal(p.hand.parent, m.obj);
  }
});

/* ------------------------------------------------------------- Ser Aurelion ------------------------------------------------------------- */

const star = (m) => m.model.parts.star;
const shaft = (m) => V(0, 1, 0).transformDirection(m.model.parts.hand.matrixWorld);
/** How far his left hand is from the haft. */
const free = (m) => {
  const L = m.model.parts.hand.worldToLocal(m.model.fighter.handL.localToWorld(V()));
  return Math.hypot(L.x, L.z);
};

test('Ser Aurelion is gilded, with a crown, a plume, a cape and two lions of his own, and a star hung in the ring of his staff', () => {
  const a = MONSTER_BUILDERS.dawnmarshal();
  const b = MONSTER_BUILDERS.dawnmarshal();
  const tris = meshes(a.root).reduce((n, m) => n + m.geometry.index.count / 3, 0);
  // There is one of him.
  assert.ok(tris > 80000 && tris < 125000, `triangles ${tris}`);
  a.root.updateMatrixWorld(true);
  const p = a.parts;
  for (const k of ['crown', 'plume', 'cape', 'skirts', 'capL', 'capR', 'tasL', 'tasR', 'star']) assert.ok(p[k], k);
  assert.equal(p.ribbons.length, 2);
  assert.ok(box(p.crown).max.y > 3.3 && box(p.crown).max.y < 4.2, `his crown: ${box(p.crown).max.y}`);
  assert.ok(box(p.cape).min.y > 0.02 && box(p.cape).min.y < 0.6, `his cape comes to his heels: ${box(p.cape).min.y}`);
  const ring = p.hand.worldToLocal(at(p.star));
  assert.ok(Math.hypot(ring.x, ring.z) < 0.05 && ring.y > 1.4, 'the star is over the haft');
  assert.ok(meshes(p.star).every((m) => m.material === a.sunFire), 'lit by its own fire');
  assert.notEqual(a.sunFire, b.sunFire);
  assert.notEqual(a.fire, b.fire);
  assert.ok(!JOINT_TYPES.includes('dawnmarshal'));
});

test('he stands with the staff planted upright beside him, whatever he does to pass the time, and takes it in both hands to fight', () => {
  for (const id of ['m1', 'm2', 'm3']) {
    const m = guard('dawnmarshal');
    m.serverId = id;
    run(m, 1);
    let i = 0;
    run(m, 45, () => {
      if (i++ % 5) return;
      const butt = box(m.model.parts.hand).min.y;
      assert.ok(shaft(m).y > 0.94, `${id} at ${m.t.toFixed(1)} s: up ${shaft(m).y}`);
      // He knocks with it, so it leaves the floor; it never goes into it.
      assert.ok(butt > -0.06 && butt < 0.5, `${id} at ${m.t.toFixed(1)} s: its butt is at ${butt}`);
    });
  }
  const s = guard('dawnmarshal');
  run(s, 2);
  assert.ok(free(s) > 0.4, 'his left hand is on his hip');
  for (const state of ['chase', 'windup', 'attack']) {
    const f = guard('dawnmarshal', 'chase');
    run(f, 0.8);
    assert.ok(shaft(f).y > 0.25 && shaft(f).z > 0.4, 'up and before him');
    f.stateN++;
    f.applyServerAnimState(state);
    run(f, 0.3);
    run(f, 0.3, () => assert.ok(free(f) < 0.22, `${state}: his left hand is ${free(f)} m from the haft`));
  }
});

test('three blows: from over his head to the floor, up from the floor behind him, and round him; the star swells and flares with each', () => {
  const type = 'dawnmarshal';
  assert.equal(strokesOf(type), 3);
  const way = (n) => strokeOf({ type, serverId: 'm1', blow: { n } }, 3);
  const blow = (kind) => {
    let n = 2;
    while (way(n) !== kind) n++;
    const m = guard(type, 'chase');
    run(m, 1);
    const size = star(m).scale.x;
    const path = [];
    const watch = () => path.push(at(star(m)));
    m.stateN = n;
    m.applyServerAnimState('windup');
    assert.equal(m.state, serverAnimState(type, 'windup', kind));
    run(m, 0.45, watch);
    assert.ok(star(m).scale.x > size * 1.2, `it drinks in light: ${size} to ${star(m).scale.x}`);
    const coil = path.at(-1).clone();
    run(m, 0.1, watch);
    m.stateN++;
    m.applyServerAnimState('attack');
    run(m, 0.34, watch);
    return { coil, end: path.at(-1), low: Math.min(...path.map((q) => q.y)), far: Math.max(...path.map((q) => q.z)) };
  };
  const say = (b) => JSON.stringify(b, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v));
  // (He is a third as big again as he is carved.)
  const smash = blow(0);
  assert.ok(smash.coil.y > 4.6 && smash.end.y < 1.3 && smash.far > 3.4, `down: ${say(smash)}`);
  const rise = blow(1);
  assert.ok(rise.coil.y < 1.5 && rise.coil.x > 1.5 && rise.end.y > 4.2 && rise.end.x < 0 && rise.far > 2.4, `up: ${say(rise)}`);
  const sweep = blow(2);
  assert.ok(sweep.coil.x < -1.4 && sweep.end.x > 2.2 && sweep.far > 2.4 && sweep.low > 1, `round: ${say(sweep)}`);
  for (const b of [smash, rise, sweep]) assert.ok(b.low > 0.6, `the star clears the floor: ${say(b)}`);
});

test('struck down he kneels at his staff, his crown falls, the star gutters out, and he stays on his knee', () => {
  for (const side of [1, -1]) {
    const m = guard('dawnmarshal', 'chase');
    run(m, 0.5);
    slay(m, side);
    const p = m.model.parts;
    const [hip, face] = [at(p.hip).y, at(p.head).y];
    run(m, 0.9);
    assert.ok(at(p.hip).y < hip - 0.3, 'down on one knee');
    assert.ok(shaft(m).y > 0.97 && Math.abs(box(p.hand).min.y - m.y) < 0.12, `the staff stands on its butt: ${box(p.hand).min.y}`);
    assert.ok(p.star.visible && p.crown.parent !== m.obj, 'still lit, still crowned');
    run(m, 1.7);
    assert.ok(!p.star.visible && light(m) < 0.4, `the light is out of it and him: ${light(m)}`);
    for (const k of ['crown', 'hand']) {
      assert.equal(p[k].parent, m.obj, `the ${k} is off him`);
      assert.ok(box(p[k]).min.y > -0.12 && at(p[k]).y - m.y < 0.8, `the ${k} lies on the ground: ${box(p[k]).min.y}`);
    }
    for (const k of ['head', 'body', 'armL', 'capR', 'cape']) assert.notEqual(p[k].parent, m.obj, `his ${k} is still on him`);
    assert.ok(at(p.head).y > 1.8 && at(p.head).y < face - 0.5, `he is still kneeling: ${face} to ${at(p.head).y}`);
    assert.ok(box(p.hand).max.y < 1, `and the ring lies flat: ${box(p.hand).max.y}`);
    assert.ok(V(0, 0, 1).transformDirection(p.head.matrixWorld).y < -0.4, 'his head bowed');
    for (const o of p.ribbons) assert.ok(box(o).min.y > -0.1, `the ribbons lie along the floor: ${box(o).min.y}`);
  }
});
