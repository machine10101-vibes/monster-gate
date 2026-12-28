import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { DONE, HITS, HOME, NAILS, PATCH_KIND, QUAKE } from '../src/entities/patchwork.js';
import { alongRod, PATCH_U as U, PORT } from '../src/entities/patchworkForm.js';

const PATCHWORK = 'patchwork';
const { skills: SK, scale: BIG } = GREAT_BOSSES[PATCHWORK];
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Old Patchwork as World 1 drives him, with nothing round him but flat ground and a hunter. */
function patchwork(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, PATCHWORK, 0, 0);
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
  const m = patchwork('chase', how);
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
  const { every } = PATCH_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (PATCH_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const fist = (m) => at(m, m.model.parts.handR, 0, -1.2, 0);
const table = (m) => at(m, m.model.parts.table);
const heart = (m) => at(m, m.model.parts.body, ...PORT.at);
/** The lengths of lightning there are to be seen, as [the middle, how long]: metres of the world, from where he stands. */
const arcs = (m) => {
  const o = m.model.arcs;
  if (!shown(o)) return [];
  const w = new THREE.Matrix4();
  return Array.from({ length: o.used }, (_, i) => { o.getMatrixAt(i, w); return o.localToWorld(V().setFromMatrixPosition(w)).sub(m.obj.position); });
};

test('Old Patchwork is a smith, a dancing-master and a cart horse, with a heart in a window and the table on his back', () => {
  const [a, b] = [MONSTER_BUILDERS[PATCHWORK](), MONSTER_BUILDERS[PATCHWORK]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(PATCHWORK), 'his wrists and heels are his own');
  for (const k of ['collar', 'heart', 'eyeR', 'eyeL', 'button', 'earL', 'tail0', 'tail1', 'table', 'gap', 'skirts', 'jaw']) assert.ok(meshes(a.parts[k]).length, k);
  assert.deepEqual([a.parts.tips.length, a.parts.mane.length, a.parts.straps.length, a.parts.souls.length, a.nails.count], [2, 4, 2, 2, NAILS]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(a.fire !== b.fire, 'each has his own light');
  const m = patchwork('idle');
  run(m, 0.6);
  const p = m.model.parts;
  // (As they are carved: how each is bent makes no odds.)
  const thick = (o) => { const [q] = o.children.filter((c) => c.isMesh); q.geometry.computeBoundingBox(); return q.geometry.boundingBox.getSize(V()).z; };
  assert.ok(thick(p.armR) > 1.35 * thick(p.armL) && thick(p.elbowR) > 1.2 * thick(p.elbowL), `the one arm is the bigger: ${thick(p.armR)}, ${thick(p.armL)}; ${thick(p.elbowR)}, ${thick(p.elbowL)}`);
  assert.ok(table(m).z < heart(m).z - 2, 'the table is behind him');
  for (const o of p.tips) assert.ok(at(m, o).y > at(m, p.head, 0, 12, 0).y, 'the rods are over his head');
  assert.ok(!shown(p.eyeL) && shown(p.eyeR) && shown(p.button) && !shown(p.gap), 'one eye, and a button');
  assert.ok(!shown(p.ghost) && p.souls.every((o) => !shown(o)), 'and nobody is to be seen but him');
});

test('half way his stitches go: the button hangs on its thread, there is an eye behind it, and the thin arm is only just on', () => {
  const [well, ill] = [patchwork('idle'), patchwork('idle', { hp: 0.4 })];
  for (const m of [well, ill]) run(m, 3);
  const [w, i] = [well.model.parts, ill.model.parts];
  assert.ok(shown(i.eyeL) && shown(i.gap) && i.loose.every(shown) && w.loose.every((o) => !shown(o)));
  assert.ok(at(well, w.button).distanceTo(at(ill, i.button)) > 0.15, 'the button is lower');
  assert.ok(w.armL.position.distanceTo(i.armL.position) > 1.5 * U, 'and so is the arm');
  assert.ok(arcs(ill).length > arcs(well).length, 'and there is more of it to be seen');
});

test('the hoof is picked up higher than the bare foot, and he goes over from the one to the other', () => {
  const m = patchwork('wander');
  const T = { L: 0, R: 0, roll: [9, -9] };
  run(m, 5, { speed: 1.1, seen: (o) => {
    if (o.t < 1) return;
    for (const k of ['L', 'R']) T[k] = Math.max(T[k], at(o, o.model.parts[`foot${k}`]).y);
    const r = way(o.model.parts.body, 0, 1, 0).x;
    T.roll = [Math.min(T.roll[0], r), Math.max(T.roll[1], r)];
  } });
  assert.ok(T.L > T.R + 0.14, `hoof ${T.L}, foot ${T.R}`);
  assert.ok(T.roll[1] - T.roll[0] > 0.12, `he rolls: ${T.roll}`);
});

test('the Hamfist comes from over his head and is on the floor in the middle of its ring', () => {
  const T = { high: 0, lands: null };
  attack('hamfist', (m, s) => { const v = fist(m); if (s < 0) T.high = Math.max(T.high, v.y); if (s > 0.02 && !T.lands) T.lands = v; });
  assert.ok(T.high > 7, `up: ${T.high}`);
  assert.ok(T.lands.y < 1.3 && Math.hypot(T.lands.x, T.lands.z - SK.hamfist.off) < 1.6, `${T.lands.toArray()} for ${SK.hamfist.off}, and ${HITS}`);
});

test('the Haymaker goes from his right to his left before him, and takes him round with it', () => {
  const seen = [];
  const T = { twist: 0 };
  attack('haymaker', (m, s) => { if (s > -0.2 && s < 0.26) seen.push([s, fist(m)]); if (s > 0.1 && s < 0.6) T.twist = Math.min(T.twist, way(m.model.parts.body, 0, 0, 1).x); });
  const xs = seen.map(([, v]) => v.x);
  assert.ok(xs[0] > 3 && Math.min(...xs) < -2, `from ${xs[0]} to ${Math.min(...xs)}`);
  const front = seen.filter(([, v]) => Math.abs(v.x) < 2).map(([, v]) => v);
  assert.ok(front.length && front.every((v) => v.z > 2.6 && v.y > 1 && v.y < 4), JSON.stringify(front.map((v) => v.toArray().map((q) => +q.toFixed(1)))));
  assert.ok(T.twist < -0.7, `and he goes with it: ${T.twist}`);
});

test('for the Galvanic Burst every nail in the room comes up, and it goes out along the six lines he draws', () => {
  const T = { up: 0, far: 0, off: 0, n: 0, ways: new Set() };
  const { arms, l, w } = SK.galvanic;
  attack('galvanic', (m, s) => {
    const { nails } = m.model;
    if (s < 0 && s > -0.1) { const q = new THREE.Matrix4(); for (let i = 0; i < NAILS; i++) { nails.getMatrixAt(i, q); if (nails.localToWorld(V().setFromMatrixPosition(q)).y > 2) T.up++; } T.up = Math.min(T.up, NAILS * 9); }
    if (s < 0.12 || s > 0.3) return;
    for (const v of arcs(m)) {
      const r = Math.hypot(v.x, v.z);
      if (v.y > 1.2 || r < 4) continue;
      const a = Math.atan2(v.x, v.z) / ((Math.PI * 2) / arms);
      const i = Math.round(a);
      T.n++;
      T.ways.add((i + arms) % arms);
      T.far = Math.max(T.far, r);
      T.off = Math.max(T.off, r * Math.abs(Math.sin((a - i) * ((Math.PI * 2) / arms))));
    }
  });
  assert.ok(T.up > NAILS * 2, `${T.up} of them off the floor`);
  assert.equal(T.ways.size, arms, 'every way');
  assert.ok(T.far > l - 1.6 && T.far < l + 0.6, `${T.far} m, for ${l}`);
  assert.ok(T.off < w / 2, `and nowhere but in the lines: ${T.off} m to the side, for ${w / 2}`);
});

test('he has the table off his back and over his head, it lands where the ring is, and the rods fetch it home', () => {
  const T = { over: 0, hands: 0, lands: null, back: null, pulled: 0 };
  const m = attack('tableturn', (o, s) => {
    const { parts: p } = o.model;
    const k = 1 + s / SK.tableturn.wind;
    if (k > 0.48 && k < 0.66) {
      T.over = Math.max(T.over, table(o).y - at(o, p.head, 0, 10, 0).y);
      T.hands = Math.max(T.hands, ...['L', 'R'].map((h) => Math.abs(p.table.worldToLocal(p[`hand${h}`].getWorldPosition(V())).z) / U));
    }
    if (s > 0 && !T.lands) T.lands = table(o);
    if (s > HOME.stirs && s < HOME.home) T.pulled = Math.max(T.pulled, arcs(o).length);
    if (s > HOME.home + 0.1 && !T.back) T.back = p.table.position.distanceTo(p.table.userData.kept);
  });
  assert.ok(T.over > 0.6, `over his head: ${T.over}`);
  assert.ok(T.hands < 9, `in his hands: ${T.hands} units from the board`);
  assert.ok(Math.hypot(T.lands.x, T.lands.z - SK.tableturn.off) < 0.6 && T.lands.y < 1, `${T.lands.toArray()} for ${SK.tableturn.off}`);
  assert.ok(T.pulled > 20, `by lightning: ${T.pulled}`);
  assert.ok(T.back < 1e-6 && m.model.parts.straps.every((o) => !o.visible), 'and it is on his back');
});

test('for the Heartquake he hits himself on the heart, twice, and the hoof comes down, and it goes out in a ring', () => {
  const T = { near: 9, twice: 0, was: 9, up: 0, down: 9, rings: [] };
  let falling = false;
  attack('heartquake', (m, s) => {
    const k = 1 + s / SK.heartquake.wind;
    const d = fist(m).distanceTo(heart(m));
    if (k < 0.42) { T.near = Math.min(T.near, d); if (d > T.was + 1e-4 && falling) { T.twice++; falling = false; } else if (d < T.was - 0.02) falling = true; T.was = d; }
    const hoof = at(m, m.model.parts.footL).y;
    if (s < 0) T.up = Math.max(T.up, hoof);
    if (s > 0.02 && s < 0.2) T.down = Math.min(T.down, hoof);
    if (s > 0.02 && s < 0.48) T.rings.push(Math.max(...arcs(m).filter((v) => v.y < 1.4).map((v) => Math.hypot(v.x, v.z))));
  });
  assert.ok(T.near < 1.4 && T.twice >= 2, `${T.near} m, ${T.twice} times`);
  assert.ok(T.up > 2.4 && T.down < 0.6, `the hoof: ${T.up}, ${T.down}`);
  assert.ok(T.rings[0] < SK.heartquake.r * 0.7 && Math.abs(Math.max(...T.rings) - QUAKE.out * U * BIG) < 1.4 && Math.abs(QUAKE.out * U * BIG - SK.heartquake.r) < 0.01, `from ${T.rings[0]} to ${Math.max(...T.rings)}`);
});

test('left alone he tries his two hands together, starts his own heart, and quiets a leg that is not his', () => {
  const hands = (m) => ['L', 'R'].map((k) => at(m, m.model.parts[`hand${k}`], 0, k === 'R' ? -4 : -2.6, 0));
  for (const [n, check, least] of [
    [0, (m) => { const [l, r] = hands(m); return l.distanceTo(r) < 1 && l.z > heart(m).z + 0.4; }, 40],
    [1, (m) => fist(m).distanceTo(heart(m)) < 1.3, 6],
    [2, (m) => { const { legL, footL } = m.model.parts; return hands(m)[0].distanceTo(at(m, legL, 0, -6, 5)) < 1.1 && at(m, footL).y > 0; }, 40],
  ]) {
    const m = patchwork('idle');
    let seen = 0;
    let hoof = 0;
    run(m, until(m, n), { seen: () => { if (check(m)) seen++; hoof = Math.max(hoof, at(m, m.model.parts.footL).y); } });
    assert.ok(seen > least, `${n}: ${seen} frames of it`);
    if (n === 2) assert.ok(hoof > 0.9, `the hoof is up: ${hoof}`);
  }
});

test('standing, walking and at a run nothing of him goes through the floor, and his arms keep clear of the rods', () => {
  for (const [state, speed] of [['idle', 0], ['wander', 1.1], ['chase', 3.3]]) {
    const m = patchwork(state);
    let low = 9;
    let near = 9;
    let i = 0;
    run(m, 3, { speed, seen: () => {
      if (i++ % 3 || m.t < 0.4) return;
      low = Math.min(low, box(m.model.root).min.y);
      for (const h of [0.2, 0.6, 1]) for (const s of [-1, 1]) { const [x, y, z] = alongRod(h); near = Math.min(near, fist(m).distanceTo(at(m, m.model.parts.body, s * x, y, z))); }
    } });
    assert.ok(low > -0.12, `${state}: ${low}`);
    assert.ok(near > 1, `${state}: ${near} m`);
  }
});

test('when it has gone out of him he sits down against his table with one hand in the other, and then there are three of them, and one is a horse', () => {
  const m = patchwork('chase', { hp: 0.3 });
  run(m, 0.5);
  Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
  const p = m.model.parts;
  const T = { low: 9, held: 9, far: 0, up: 0 };
  let u = 0;
  run(m, DONE.gone + 0.3, { seen: () => {
    u += DT;
    if (u > 1.4 && u < DONE.sinks[0]) T.low = Math.min(T.low, box(p.hip).min.y, box(p.handR).min.y, box(p.footL).min.y, box(p.footR).min.y);
    if (Math.abs(u - 3.3) < DT / 2) {
      T.hip = at(m, p.hip).y;
      T.stands = way(p.table, 0, 1, 0).y;
      T.behind = at(m, p.body).z - table(m).z;
      T.held = at(m, p.handL, 0, -2.6, 0).distanceTo(at(m, p.handR, 0, -4, 0));
      T.souls = shown(p.ghost);
    }
    if (u > DONE.leave[0] + 0.2 && u < DONE.leave[1] - 0.1) { T.three = (T.three ?? true) && shown(p.ghost) && p.souls.every(shown); const v = at(m, p.ghost); T.up = Math.max(T.up, v.y); T.far = Math.max(T.far, Math.hypot(v.x, v.z)); }
  } });
  assert.ok(T.hip < 1.8 && T.stands > 0.97 && T.behind > 1, `he sits, and it stands behind him: ${JSON.stringify(T)}`);
  assert.ok(T.held < 0.9, `the one in the other: ${T.held}`);
  assert.ok(T.low > -0.12, `nothing of him in the floor: ${T.low}`);
  assert.ok(!T.souls && T.three && T.up > 5 && T.far > 4, `three, and away: ${JSON.stringify(T)}`);
  assert.ok(!shown(p.body) && !shown(p.table) && !shown(p.ghost), 'and none of them is there');
});
