import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { GREAT_KITS } from '../src/data/greatKits.js';
import { glance } from '../src/entities/beastMoves.js';
import { BEADS, DONE, THORNE_KIND, WORTS } from '../src/entities/doctorThorne.js';
import { FLASK, SAW, STILL_AT, THORNE_U as U } from '../src/entities/doctorThorneForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const THORNE = 'doctorthorne';
const SK = GREAT_BOSSES[THORNE].skills;
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Doctor Thorne as World 1 drives him, with nothing round him but flat ground and a hunter. */
function thorne(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, THORNE, 0, 0);
  Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: id, stateN: 1 });
  m.hp = m.maxHp * hp;
  m.applyServerAnimState(state);
  return m;
}
function run(m, secs, { speed = 0, seen = () => {} } = {}) {
  for (let i = 0; i < Math.round(secs / DT); i++) {
    clock += DT * 1000;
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
/** One of his attacks from its first moment until he is himself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how) {
  const m = thorne('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  const { every } = THORNE_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (THORNE_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const palm = (m, k) => at(m, m.model.parts[`hand${k}`], 0, -2.6, 0);
const beak = (m) => at(m, m.model.parts.mask, 0, -1.6, 18.4);
/** How far a point is from the nearest part of his mask. */
const toMask = (m, v) => new THREE.Line3(at(m, m.model.parts.mask, 0, 4, 5), beak(m)).closestPointToPoint(v, true, V()).distanceTo(v);

test('Doctor Thorne wears a mask with a beak, and on his back a copper still with five flasks behind his hat', () => {
  const [a, b] = [MONSTER_BUILDERS[THORNE](), MONSTER_BUILDERS[THORNE]()];
  const all = meshes(a.root);
  assert.ok(all.length < 60, `${all.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(THORNE), 'his wrists and heels are his own');
  for (const k of ['mask', 'jaw', 'hose', 'lensL', 'lensR', 'shards', 'lids', 'hat', 'still', 'jar', 'skirts', 'black', 'vial']) assert.ok(meshes(a.parts[k]).length, k);
  assert.deepEqual([a.parts.flasks.length, a.parts.leech.length, a.parts.scraps.count, a.parts.worts.count], [5, BEADS + 1, 9, WORTS]);
  for (const k of ['black', 'vial', 'shards', 'lids', 'scraps', 'worts']) assert.ok(!a.parts[k].visible, `${k} is not to be seen until there is a reason`);
  const [one, two] = [all, meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(a.fire !== b.fire, 'each has his own light');
  const m = thorne('idle');
  run(m, 0.6);
  const p = m.model.parts;
  const tall = box(p.hat).max.y;
  assert.ok(tall > 4.8 && tall < 6.4, `${tall} m to the top of his hat`);
  const v = beak(m);
  assert.ok(v.z > at(m, p.head).z + 1.4 && v.y < at(m, p.head, 0, 5, 0).y, 'the beak goes before him, and down');
  for (const o of p.flasks) assert.ok(at(m, o, 0, FLASK.mid, 0).y > at(m, p.body, 0, 8, 0).y, 'they stand up round his head');
});

test('half way he loses a glass, and there is somebody behind it', () => {
  const [well, ill] = [thorne('idle'), thorne('idle', { hp: 0.4 })];
  for (const m of [well, ill]) run(m, 0.3);
  assert.ok(!well.model.parts.shards.visible && well.model.parts.whole.every((o) => o.visible));
  assert.ok(ill.model.parts.shards.visible && ill.model.parts.whole.every((o) => !o.visible));
  assert.ok(shown(ill.model.parts.lensL.children[0]), 'only the one');
});

test('he shakes the black flask by his ear, and it lands in the middle of the ring it was thrown at', () => {
  const T = { ear: 9, hand: 0, lands: null, high: 0 };
  attack('blackflask', (m, s) => {
    const { black, head } = m.model.parts;
    const k = 1 + s / SK.blackflask.wind;
    if (!black.visible) return;
    const v = at(m, black, 0, FLASK.mid, 0);
    if (k > 0.3 && k < 0.5) T.ear = Math.min(T.ear, v.distanceTo(at(m, head, -6, 4, 1)));
    if (k > 0.32 && k < 0.7) T.hand = Math.max(T.hand, v.distanceTo(palm(m, 'L')));
    if (k > 0.72) T.high = Math.max(T.high, v.y);
    if (s < 0) T.lands = v;
  });
  assert.ok(T.ear < 1.1, `${T.ear} m from his ear`);
  assert.ok(T.hand < 0.7, `in his hand: ${T.hand} m`);
  assert.ok(Math.abs(T.lands.z - SK.blackflask.off) < 1 && T.lands.y < 1 && T.high > 5, `${T.lands.toArray()} by way of ${T.high}`);
});

test('for Miasma he has himself by the beak and it goes up, and then it is open and goes round from his left to his right', () => {
  const T = { held: 9, up: -9, jaw: 0, from: 0, to: 0 };
  attack('miasma', (m, s) => {
    const { jaw } = m.model.parts;
    const k = 1 + s / SK.miasma.wind;
    if (k > 0.45 && k < 0.8) { T.held = Math.min(T.held, toMask(m, palm(m, 'L'))); T.up = Math.max(T.up, way(m.model.parts.head, 0, 0, 1).y); }
    if (s > 0 && s < 0.5) T.jaw = Math.max(T.jaw, jaw.rotation.x);
    if (s > 0 && s < 0.7) { const { x } = beak(m); T.from = Math.min(T.from, x); T.to = Math.max(T.to, x); }
  });
  assert.ok(T.held < 0.55, `his hand is ${T.held} m from it`);
  assert.ok(T.up > 0.3, `it goes up: ${T.up}`);
  assert.ok(T.jaw > 0.4, `and opens: ${T.jaw}`);
  assert.ok(T.from < -0.7 && T.to > 0.7, `from ${T.from} to ${T.to}`);
});

test('the saw goes across before him, and back', () => {
  const seen = [];
  attack('bonesaw', (m, s) => { if (s > -0.2 && s < 0.5) seen.push([s, at(m, m.model.parts.hand, 0, SAW.tip, 0)]); });
  const x = (a, b) => seen.filter(([s]) => s > a && s < b).map(([, v]) => v.x);
  assert.ok(x(-0.2, -0.05)[0] > 2.4, `from his right: ${x(-0.2, -0.05)[0]}`);
  const left = Math.min(...x(-0.05, 0.22));
  assert.ok(left < -1.4, `to his left: ${left}`);
  assert.ok(Math.max(...x(0.3, 0.5)) > 2, `and back: ${Math.max(...x(0.3, 0.5))}`);
  const front = seen.filter(([s, v]) => s > -0.12 && s < 0.4 && Math.abs(v.x) < 1.6).map(([, v]) => v);
  assert.ok(front.length && front.every((v) => v.z > 2.6 && v.y > 0.4 && v.y < 4.6), JSON.stringify(front.map((v) => v.toArray().map((q) => +q.toFixed(1)))));
});

test('the leech goes out of his sleeve as far as the lance reaches, drinks, and is home again', () => {
  const T = { far: 0, x: 0, gap: 0, fat: 1, back: 9 };
  const m = attack('leechlance', (o, s) => {
    const { leech } = o.model.parts;
    const v = at(o, leech[0]);
    if (s > -0.01 && s < 0.25) { T.far = Math.max(T.far, v.z); T.x = Math.max(T.x, Math.abs(v.x)); }
    for (let i = 1; i < BEADS; i++) if (leech[i + 1].visible) T.gap = Math.max(T.gap, at(o, leech[i + 1], 0, 7, 0).distanceTo(at(o, leech[i])));
    if (s > 0.1 && s < 0.4) T.fat = Math.max(T.fat, ...leech.slice(1).map((q, i) => leech[i + 1].scale.x / (leech[Math.min(BEADS, i + 2)].scale.x || 1)));
    if (s > 0.9 && s < 1) T.back = at(o, leech[0]).distanceTo(palm(o, 'L'));
  });
  assert.ok(Math.abs(T.far + SK.leechlance.lunge - SK.leechlance.l) < 1.4, `${T.far} m, and ${SK.leechlance.lunge} of his own, for ${SK.leechlance.l}`);
  assert.ok(T.x < 1.2, `straight before him: ${T.x}`);
  assert.ok(T.gap < 0.05, `all of a piece: ${T.gap}`);
  assert.ok(T.fat > 1.25, `something goes down it: ${T.fat}`);
  assert.ok(T.back < 1.2, `it is in again: ${T.back}`);
  assert.ok(m.model.parts.fistL.visible === false, 'and he has his hand again');
});

test('he bows, and the five go up off his back and come down on the five marks', () => {
  const T = { bow: 0, up: [0, 0, 0, 0, 0], down: [] };
  const spots = GREAT_KITS[THORNE].spots('cruelmedicine', 0, 0, 0);
  const m = attack('cruelmedicine', (o, s) => {
    const { flasks, body } = o.model.parts;
    if (s < -0.5) T.bow = Math.max(T.bow, way(body, 0, 1, 0).z);
    if (s < 0) { T.down = flasks.map((q) => at(o, q, 0, FLASK.mid, 0)); T.down.forEach((v, i) => { T.up[i] = Math.max(T.up[i], v.y); }); }
  });
  assert.ok(T.bow > 0.7, `he bows: ${T.bow}`);
  assert.equal(spots.length, 5);
  T.down.forEach((v, i) => assert.ok(Math.hypot(v.x - spots[i].x, v.z - spots[i].z) < 0.8 && v.y < 2.2 && T.up[i] > 5.4, `${i}: ${v.toArray().map((q) => q.toFixed(1))} by way of ${T.up[i].toFixed(1)}, for ${spots[i].x.toFixed(1)}, ${spots[i].z.toFixed(1)}`));
  for (const o of m.model.parts.flasks) assert.ok(o.visible && o.scale.x > 0.9 && o.position.distanceTo(o.userData.kept.p) < 0.01, 'and there are five more');
});

test('left alone he reads his letter, holds a phial up to the light, and lets the leech have a look at him', () => {
  for (const [n, check] of [
    [0, (m) => { const { scraps, head } = m.model.parts; if (!scraps.visible) return false; const v = V().setFromMatrixPosition(new THREE.Matrix4().fromArray(scraps.instanceMatrix.array, 4 * 16)); const e = scraps.localToWorld(v).sub(m.obj.position); return e.distanceTo(at(m, head, 0, 5, 6)) < 2.4 && way(head, 0, 0, 1).dot(e.sub(at(m, head, 0, 5, 3)).normalize()) > 0.6; }],
    [1, (m) => m.model.parts.vial.visible && at(m, m.model.parts.vial).y > at(m, m.model.parts.head, 0, 6, 0).y],
    [2, (m) => { const { leech, head } = m.model.parts; const v = at(m, leech[0]); return v.distanceTo(palm(m, 'L')) > 1 && way(leech[0], 0, 1, 0).dot(at(m, head, 0, 5, 9).sub(v).normalize()) > 0.4; }],
  ]) {
    const m = thorne('idle');
    let seen = 0;
    run(m, until(m, n), { seen: () => { if (check(m)) seen++; } });
    assert.ok(seen > 60, `${n}: ${seen} frames of it`);
  }
});

test('standing, walking and at a run nothing of him goes through the floor, nor his saw through his hat', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.1], ['chase', 3.3]]) {
    const m = thorne(state);
    let low = 9;
    let near = 9;
    let i = 0;
    run(m, 3, { speed, seen: () => {
      if (i++ % 3 || m.t < 0.4) return;
      low = Math.min(low, box(m.model.root).min.y);
      for (let y = SAW.root; y <= SAW.tip; y += 4) near = Math.min(near, at(m, m.model.parts.hand, 0, y, 0).distanceTo(at(m, m.model.parts.hat, 0, 2, 0)));
    } });
    assert.ok(low > -0.12, `${state}: ${low}`);
    assert.ok(near > 1, `${state}: the saw is ${near} m from the middle of his hat`);
  }
});

test('he takes off his hat and then his mask, reads his letter once more, lies down, and flowers come up over him', () => {
  const m = thorne('chase', { hp: 0.3 });
  run(m, 0.5);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const p = m.model.parts;
  const T = { maskOff: 0, page: 0, low: 9, worts: 0, lies: 0 };
  let u = 0;
  run(m, DONE.gone + 0.3, { seen: () => {
    u += DT;
    if (Math.abs(u - 2.3) < DT / 2) { T.maskOff = at(m, p.mask, 0, 4, 6).distanceTo(at(m, p.head, 0, 4, 4)); T.page = p.scraps.visible ? 1 : 0; T.hat = at(m, p.hat).y; T.stands = way(p.still, 0, 1, 0).y; }
    if (Math.abs(u - 4) < DT / 2) { T.lies = Math.abs(way(p.body, 0, 1, 0).y); T.lids = p.lids.visible; T.head = at(m, p.head).y; T.where = at(m, p.hip).toArray(); }
    if (u > 2.4 && u < DONE.sinks[0]) for (const k of ['handL', 'handR', 'head', 'elbowL', 'elbowR']) T.low = Math.min(T.low, box(p[k]).min.y);
    if (u > 4.2 && u < 4.3) { const w = new THREE.Matrix4(); T.worts = 0; for (let i = 0; i < WORTS; i++) { p.worts.getMatrixAt(i, w); if (V().setFromMatrixScale(w).y > 0.6) T.worts++; } }
  } });
  assert.ok(T.maskOff > 1.2 && T.hat < 1.4 && T.page, JSON.stringify(T));
  assert.ok(T.stands > 0.97, 'the still is on its own feet');
  assert.ok(T.lies < 0.4 && T.head < 1.4 && T.lids, `asleep: ${JSON.stringify(T)}`);
  assert.ok(T.low > -0.2, `nothing of him in the floor: ${T.low}`);
  assert.ok(T.worts > WORTS * 0.9, `${T.worts} flowers`);
  assert.ok(!shown(p.body), 'and he is not there');
});
