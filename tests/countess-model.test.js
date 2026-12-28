import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { COUNTESS_KIND, DONE, DROPS, FANS, GLASSED, STEP } from '../src/entities/countess.js';
import { COUNTESS_U as U, SICKLE } from '../src/entities/countessForm.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const COUNTESS = 'countess';
const SK = GREAT_BOSSES[COUNTESS].skills;
const DT = 1 / 60;
// She keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** The Countess as World 1 drives her, with nothing round her but flat ground and a hunter. */
function countess(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, COUNTESS, 0, 0);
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
/** One of her attacks from its first moment until she is herself again: `seen(m, s)`, s seconds from the landing. */
function attack(name, seen, how) {
  const m = countess('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.2]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs her on to the first stretch in which the habit `n` is what she does, by the dice every screen throws. */
function until(m, n) {
  const { every } = COUNTESS_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (COUNTESS_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where she stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const point = (m) => at(m, m.model.parts.hand, ...SICKLE.point);
const haft = (m) => way(m.model.parts.hand, 0, 1, 0);
const mouth = (m) => at(m, m.model.parts.head, 0, 2, 5);
const palm = (m) => at(m, m.model.parts.handL);
/** The middle of her fan, when it is open. */
const leaf = (m) => at(m, m.model.parts.spread, 0, 0, 7);
/** Every drop there is to be seen, from where she stands. */
function drops(m) {
  const { drops: d } = m.model;
  if (!d.visible) return [];
  const [M, out] = [new THREE.Matrix4(), []];
  for (let i = 0; i < DROPS; i++) {
    d.getMatrixAt(i, M);
    if (M.getMaxScaleOnAxis() > 0.05) out.push(V().setFromMatrixPosition(M).applyMatrix4(d.matrixWorld).sub(m.obj.position));
  }
  return out;
}
const most = (list, f) => list.reduce((n, v) => Math.max(n, f(v)), -Infinity);
const floorOf = (m, o) => box(o).min.y - m.y;

test('the Countess is in a red gown and a tall collar, in a bath of it, with a sickle made of the same', () => {
  const [a, b] = [MONSTER_BUILDERS[COUNTESS](), MONSTER_BUILDERS[COUNTESS]()];
  const n = meshes(a.root).reduce((t, m) => t + (m.geometry.index.count / 3) * (m.isInstancedMesh ? m.count : 1), 0);
  assert.ok(n > 60000 && n < 76000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(COUNTESS), 'her wrists and heels are her own');
  for (const k of ['collar', 'young', 'old', 'hair', 'locks', 'crown', 'fan', 'spread', 'blade', 'pool', 'tiles', 'glass', 'fin', 'skirts']) assert.ok(meshes(a.parts[k]).length, k);
  for (const k of ['old', 'locks', 'spread', 'tiles', 'glass', 'fin']) assert.ok(!a.parts[k].visible, `${k} is not to be seen until there is a reason`);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(one.some((m) => m.material === a.fire) && a.fire !== b.fire, 'the shine on her is her own');
  for (const state of ['idle', 'chase']) {
    const m = countess(state);
    run(m, 1.5);
    const tall = box(m.model.parts.hair).max.y;
    assert.ok(tall > 5.6 && tall < 7.4, `${tall} m to the top of her hair`);
    assert.ok(haft(m).y > 0.3 && point(m).y > 3, `${state}: her sickle is up`);
  }
});

test('the bath goes along under her, and a little behind, and stays on the floor', () => {
  const m = countess('chase');
  run(m, 1);
  const { pool, hip } = m.model.parts;
  const T = { low: 9, high: -9, behind: 0 };
  run(m, 1.2, { speed: 3.4 });
  run(m, 1, { speed: 3.4, seen: () => {
    const y = box(pool).min.y - m.y;
    [T.low, T.high] = [Math.min(T.low, y), Math.max(T.high, y)];
    T.behind = Math.max(T.behind, at(m, hip).z - at(m, pool).z);
  } });
  assert.ok(T.low > -0.04 && T.high < 0.08, JSON.stringify(T));
  assert.ok(T.behind > 0.4 && T.behind < 2, JSON.stringify(T));
  run(m, 1.5);
  assert.ok(Math.abs(at(m, pool).z) < 0.3, 'and it catches her up');
});

test('the sickle runs out into a lash, and she lays it the length of the line', () => {
  const T = { melts: null, up: 0, far: 0, wide: 0, high: 0, sets: null };
  attack('bloodlash', (m, s) => {
    const d = drops(m);
    if (T.melts == null && !m.model.parts.blade.visible) T.melts = s;
    if (s < -0.2 && s > -0.4) T.up = Math.max(T.up, most(d, (v) => v.y));
    if (s >= 0 && s < 0.1) { T.far = Math.max(T.far, most(d, (v) => v.z)); T.wide = Math.max(T.wide, most(d.filter((v) => v.z > 5), (v) => Math.abs(v.x))); T.high = Math.max(T.high, most(d.filter((v) => v.z > 5), (v) => v.y)); }
    if (s > 0.1 && T.sets == null && m.model.parts.blade.visible && !d.length) T.sets = s;
  });
  assert.ok(T.melts != null && T.melts < -0.4, JSON.stringify(T));
  assert.ok(T.up > 6, `it goes ${T.up} m up behind her`);
  assert.ok(Math.abs(T.far - SK.bloodlash.l) < 1, `${T.far} m along a line of ${SK.bloodlash.l}`);
  assert.ok(T.wide < SK.bloodlash.w / 2 && T.high < 1.8, JSON.stringify(T));
  assert.ok(T.sets > 0.4 && T.sets < 1, `it is a sickle again after ${T.sets} s`);
});

test('she calls it up out of the floor round her, higher than her crown, before it comes down', () => {
  const T = { first: 0, high: 0, near: 9, open: false, gone: null, arms: 0 };
  attack('crimsonrain', (m, s) => {
    const d = drops(m);
    const k = 1 + s / SK.crimsonrain.wind;
    if (k > 0.16 && k < 0.2) T.first = most(d, (v) => v.y);
    if (k > 0.75 && s < 0) { T.high = Math.max(T.high, most(d, (v) => v.y)); T.near = Math.min(T.near, -most(d, (v) => -Math.hypot(v.x, v.z))); T.open ||= m.model.parts.spread.visible; T.arms = Math.max(T.arms, Math.min(palm(m).y, at(m, m.model.parts.hand).y)); }
    if (s > 0 && T.gone == null && !d.length) T.gone = s;
  });
  assert.ok(T.first < 3 && T.high > 10, JSON.stringify(T));
  assert.ok(T.near > 0.6 && T.open && T.arms > 4.4, JSON.stringify(T));
  assert.ok(T.gone < 0.35, `it has all gone up ${T.gone} s after`);
});

test('for the wave she curtseys to the floor, and it goes over the fan in front of her', () => {
  const T = { hips: [0, 9], far: 0, turns: [9, -9], round: 0, high: 0 };
  attack('bathwave', (m, s) => {
    const y = at(m, m.model.parts.hip).y;
    const d = drops(m);
    if (s < -0.9) T.hips[0] = Math.max(T.hips[0], y);
    if (s < 0 && s > -0.5) { T.hips[1] = Math.min(T.hips[1], y); T.round = Math.max(T.round, most(d, (v) => -v.z)); }
    if (s > 0.1 && s < 0.5) {
      T.far = Math.max(T.far, most(d, (v) => Math.hypot(v.x, v.z)));
      T.high = Math.max(T.high, most(d, (v) => v.y));
      for (const v of d) { const a = Math.atan2(v.x, v.z); T.turns = [Math.min(T.turns[0], a), Math.max(T.turns[1], a)]; }
    }
  });
  assert.ok(T.hips[0] - T.hips[1] > 0.6, `her hips go from ${T.hips[0]} to ${T.hips[1]} m`);
  assert.ok(T.round > 1.6, 'it is all round her first');
  assert.ok(T.far > 11 && T.high > 0.8 && T.high < 3, JSON.stringify(T));
  assert.ok(T.turns[0] < -0.6 && T.turns[1] > 0.6 && T.turns[1] < 1.4, JSON.stringify(T));
});

test('she drinks from behind her fan, and it is not the same face that puts it down', () => {
  const T = { hid: 9, far: 0, mouth: 9, old: 0, young: null };
  attack('thirst', (m, s) => {
    const k = 1 + s / SK.thirst.wind;
    const { young, old, spread } = m.model.parts;
    const d = drops(m);
    if (k > 0.5 && s < -0.2) { T.hid = Math.min(T.hid, leaf(m).distanceTo(mouth(m))); T.far = Math.max(T.far, most(d, (v) => Math.hypot(v.x, v.z))); T.mouth = Math.min(T.mouth, -most(d, (v) => -v.distanceTo(mouth(m)))); assert.ok(spread.visible && young.visible); }
    if (s > 0 && s < 0.5) { assert.ok(old.visible && !young.visible); T.old = Math.max(T.old, old.scale.y); }
    if (s > 0.7 && T.young == null) T.young = young.visible && !old.visible;
  });
  assert.ok(T.hid < 1.7, `the fan is ${T.hid} m from her mouth`);
  assert.ok(T.far > SK.thirst.r * 0.85 && T.far < SK.thirst.r * 1.2, `it comes ${T.far} m to her`);
  assert.ok(T.mouth < 1.2 && T.old > 1.08 && T.young, JSON.stringify(T));
});

test('she goes down into the bath, and a blade goes round in it, and she comes up out of it with a cut', () => {
  const T = { under: [9, -9], round: 0, top: 9, cut: 0, stands: 0 };
  let last = null;
  const m = attack('mirrorstep', (o, s) => {
    const { fin, crown, pool } = o.model.parts;
    const k = 1 + s / SK.mirrorstep.wind;
    const base = o.model.fighter.base;
    if (!base.visible) T.under = [Math.min(T.under[0], s), Math.max(T.under[1], s)];
    if (k > STEP.under && s < 0) T.top = Math.min(T.top, at(o, crown).y);
    if (s < 0 && k > STEP.fin + 0.1) {
      assert.ok(fin.visible && box(fin).max.y > 1, 'its back is out of it');
      const d = at(o, fin);
      const a = Math.atan2(d.x, d.z - 0.4);
      if (last != null) T.round += Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last)));
      last = a;
    }
    assert.ok(Math.abs(box(pool).min.y - o.y) < 0.12, 'and the bath is on the floor');
    if (s > 0.2 && s < 0.5) T.cut = Math.max(T.cut, point(o).z);
  });
  assert.ok(T.under[0] < -0.2 && T.under[1] > 0.04, JSON.stringify(T));
  assert.ok(T.top < 0, `her crown is ${T.top} m up`);
  assert.ok(T.round > 2, `it goes ${T.round} round`);
  assert.ok(T.cut > 3, `the point is ${T.cut} m before her`);
  run(m, 0.5);
  assert.ok(!m.model.parts.fin.visible && m.model.fighter.base.visible);
  for (const k of ['footL', 'footR']) assert.ok(Math.abs(floorOf(m, m.model.parts[k])) < 0.15, `${k} is on the floor again`);
});

test('left alone she has a glass brought up, and fans herself, and shakes her hem, and tastes the sickle', () => {
  const G = [{ glass: 0, near: 9, before: 0, turns: [0, 0] }, { open: 0, near: 9, beats: [9, -9] }, { low: 9, looks: 0 }, { over: 9, back: 0 }];
  const see = [
    (m, u, g) => {
      const { glass, head, hair } = m.model.parts;
      if (u > GLASSED[1] && u < GLASSED[4]) { g.glass = Math.max(g.glass, box(glass).max.y - m.y); g.before = Math.max(g.before, at(m, glass).z); g.near = Math.min(g.near, palm(m).distanceTo(at(m, hair, -6, 12, 0))); const x = way(head, 0, 0, 1).x; g.turns = [Math.min(g.turns[0], x), Math.max(g.turns[1], x)]; }
    },
    (m, u, g) => { if (u > FANS[1] && u < FANS[4] - 0.05) { assert.ok(m.model.parts.spread.visible); g.open++; g.near = Math.min(g.near, leaf(m).distanceTo(mouth(m))); const y = leaf(m).z; g.beats = [Math.min(g.beats[0], y), Math.max(g.beats[1], y)]; } },
    (m, u, g) => { if (u > 0.2 && u < 0.6) { g.low = Math.min(g.low, palm(m).y); g.looks = Math.min(g.looks, way(m.model.parts.head, 0, 0, 1).y); } },
    (m, u, g) => { if (u > 0.4 && u < 0.66) { const [a, b] = [point(m), mouth(m)]; g.over = Math.min(g.over, Math.hypot(a.x - b.x, a.z - b.z)); assert.ok(a.y > b.y); g.back = Math.max(g.back, way(m.model.parts.head, 0, 0, 1).y); } },
  ];
  see.forEach((look, n) => {
    const m = countess('idle');
    const every = until(m, n);
    const from = m.t;
    run(m, every, { seen: () => { if (m.fighting?.one === COUNTESS_KIND.habits[n]) look(m, (m.t - from) / every, G[n]); } });
    assert.ok(!m.model.parts.glass.visible && !m.model.parts.spread.visible, `${n}: she puts it away`);
  });
  assert.ok(G[0].glass > 1.8 && G[0].before > 1.6 && G[0].near < 1.6 && G[0].turns[0] < -0.2 && G[0].turns[1] > 0.2, JSON.stringify(G[0]));
  assert.ok(G[1].open > 60 && G[1].near < 1.8 && G[1].beats[1] - G[1].beats[0] > 0.3, JSON.stringify(G[1]));
  assert.ok(G[2].low < 3 && G[2].looks < -0.2, JSON.stringify(G[2]));
  assert.ok(G[3].over < 0.6 && G[3].back > 0.3, JSON.stringify(G[3]));
});

test('when it goes against her the powder comes off, and her hair with it, and the bath gets bigger', () => {
  const size = [1, 0.4].map((hp) => {
    const m = countess('chase', { hp });
    run(m, 1.5);
    const { young, old, locks, pool } = m.model.parts;
    assert.deepEqual([young.visible, old.visible, locks.visible], hp === 1 ? [true, false, false] : [false, true, true], `at ${hp}`);
    return pool.scale.x;
  });
  assert.ok(size[1] > size[0] + 0.08, `${size}`);
});

test('dead, it all runs out of her, and there is nobody behind the fan, and for a moment the water is clear', () => {
  for (const side of [1, -1]) {
    const m = countess('chase');
    run(m, 0.8);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const T = {};
    let low = 9;
    let size = 0;
    run(m, 5.9, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('bursts', !p.blade.visible);
      f('hides', p.spread.visible && u < DONE.empties && leaf(m).distanceTo(mouth(m)) < 1.8);
      f('empty', 'hides' in T && !p.head.visible);
      f('crowned', 'empty' in T && at(m, p.crown).y < 1.3 && u > DONE.lands);
      f('clear', 'crowned' in T && p.tiles.visible && p.tiles.scale.x > 1.4);
      f('red', 'clear' in T && !p.tiles.visible);
      size = Math.max(size, p.pool.scale.x);
      if (u > 0.2) low = Math.min(low, ...['crown', 'spread', 'pool', 'hand', 'body', 'hip'].filter((k) => p[k].visible).map((k) => floorOf(m, p[k])));
    } });
    const order = ['bursts', 'hides', 'empty', 'crowned', 'clear', 'red'];
    for (const k of order) assert.ok(k in T, `side ${side}: ${k} of ${JSON.stringify(T)}`);
    order.forEach((k, i) => assert.ok(!i || T[k] >= T[order[i - 1]], `${order[i - 1]} and then ${k}: ${JSON.stringify(T)}`));
    assert.ok(size > 1.6, `the bath is ${size} of what it was`);
    assert.ok(low > -0.12, `something of hers is ${low} m under the floor`);
    assert.ok(T.red < m.lasts, `${m.lasts} s`);
  }
});
