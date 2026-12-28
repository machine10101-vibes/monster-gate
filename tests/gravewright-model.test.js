import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { COFFIN, CROWN, GRAVE_U as U, HAT, SPADE } from '../src/entities/gravewrightForm.js';
import { GRAVEWRIGHT_KIND } from '../src/entities/gravewright.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const VANE = 'gravewright';
const SK = GREAT_BOSSES[VANE].skills;
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Vane as World 1 drives him, with nothing round him but flat ground and a hunter. */
function vane(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, VANE, 0, 0);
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
  const m = vane('chase', how);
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
  const { every } = GRAVEWRIGHT_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (GRAVEWRIGHT_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const point = (m) => at(m, m.model.parts.hand, 0, SPADE.tip);
const palm = (m, k) => at(m, m.model.parts[`hand${k}`], 0, -2.6, 0);
/** How far a point is from the nearest part of the haft. */
const haft = (m, v) => new THREE.Line3(at(m, m.model.parts.hand, 0, SPADE.butt), at(m, m.model.parts.hand, 0, SPADE.blade)).closestPointToPoint(v, true, V()).distanceTo(v);

test('Mortimer Vane wears four candles, a coffin with somebody in it, and a spade over his shoulder', () => {
  const [a, b] = [MONSTER_BUILDERS[VANE](), MONSTER_BUILDERS[VANE]()];
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 60000 && n < 76000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(VANE), 'his wrists and heels are his own');
  for (const k of ['jaw', 'hat', 'lantern', 'coffin', 'lid', 'skirts', 'sod', 'deadL', 'deadR', 'deadForeL', 'deadForeR', 'ember']) assert.ok(meshes(a.parts[k]).length, k);
  assert.equal(a.parts.flames.length, 3);
  for (const k of ['sod', 'deadL', 'deadR', 'ember']) assert.ok(!a.parts[k].visible, `${k} is not to be seen until there is a reason`);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  for (const mat of ['fire', 'candles']) assert.ok(one.some((m) => m.material === a[mat]) && a[mat] !== b[mat], `${mat}: each has his own`);
  const m = vane('idle');
  run(m, 0.6);
  const p = m.model.parts;
  const tall = box(p.hat).max.y;
  assert.ok(tall > 6.5 && tall < 7.6, `${tall} m to the top of his hat`);
  assert.ok(point(m).z < 0 && point(m).y > 5, 'the blade is behind his shoulder');
  assert.ok(palm(m, 'L').distanceTo(at(m, p.body, -5, 8.4, 7.4)) < 0.6, 'and his other hand has the strap');
});

test('both hands are on the haft for a blow: it comes from over his hat into the floor, and heaves up what was there', () => {
  const T = { high: 0, low: 9, far: 0, up: 0, left: 0 };
  attack('gravecleave', (m, s) => {
    const v = point(m);
    if (s < -0.2) T.high = Math.max(T.high, v.y - box(m.model.parts.hat).max.y);
    if (s > -0.03 && s < 0.08) { T.low = Math.min(T.low, v.y); T.far = Math.max(T.far, v.z); }
    if (s > 0.3 && s < 0.6) T.up = Math.max(T.up, v.y);
    if (s > -0.3 && s < 0.5) T.left = Math.max(T.left, haft(m, palm(m, 'L')));
  });
  assert.ok(T.high > 0.6, `the point is ${T.high} m over his hat`);
  assert.ok(T.low < 0.25 && T.far > 5, `it is ${T.low} m from the floor, ${T.far} m before him`);
  assert.ok(T.up > 2.4, `and turned up to ${T.up} m`);
  assert.ok(T.left < 0.35, `his left hand comes ${T.left} m off it`);
});

test('mowing, the blade goes out before him from his right to his left, and low', () => {
  const seen = [];
  attack('sodscythe', (m, s) => { if (s > -0.2 && s < 0.2) seen.push(point(m)); });
  const right = Math.max(...seen.map((v) => v.x));
  const left = Math.min(...seen.map((v) => v.x));
  assert.ok(right > 3 && left < -3, `from ${right} to ${left}`);
  assert.ok(Math.max(...seen.map((v) => v.z)) > 5, `${Math.max(...seen.map((v) => v.z))} m before him`);
  const front = seen.filter((v) => Math.abs(v.x) < 2.5);
  assert.ok(front.length && front.every((v) => v.z > 3.4 && v.y < 1.6 && v.y > -0.2), JSON.stringify(front.map((v) => v.toArray().map((q) => +q.toFixed(1)))));
});

test('he pitches the coffin off his back to the middle of the ring, and there is another in the ground behind him', () => {
  const T = { over: false, hand: 9, lands: null, gone: false, rises: false };
  const m = attack('coffintoss', (o, s) => {
    const { coffin, hat } = o.model.parts;
    const v = at(o, coffin);
    const k = 1 + s / SK.coffintoss.wind;
    if (k > 0.58 && k < 0.66) {
      T.over = v.y > box(hat).min.y;
      T.hand = Math.min(T.hand, box(coffin).distanceToPoint(palm(o, 'L').add(o.obj.position)));
    }
    if (Math.abs(s) < 0.012) T.lands = v.clone();
    if (s > 0.1 && s < 0.4 && !coffin.visible) T.gone = true;
    if (s > 0.6 && s < 0.9 && v.z < 0) T.rises = true;
  });
  assert.ok(T.over && T.hand < 0.3, `over his head, on his hand: ${T.hand} m`);
  assert.ok(Math.abs(T.lands.z - SK.coffintoss.off) < 0.6 && T.lands.y < 3, `it lands ${T.lands.z} m off, ${T.lands.y} m up`);
  assert.ok(T.gone && T.rises, JSON.stringify(T));
  assert.ok(m.model.parts.coffin.position.distanceTo(m.model.parts.coffin.userData.kept.p) < 0.1, 'and he has it on');
});

test('he goes down on his knee and knocks three times, and it is the third that lands', () => {
  let [down, knocks, last] = [false, 0, 9];
  const when = [];
  attack('restlesshands', (m, s) => {
    const y = palm(m, 'L').y;
    if (y < 0.25 && !down) { knocks++; when.push(s); }
    if (y < 0.25 || y > 0.6) down = y < 0.25;
    if (s < 0) last = haft(m, palm(m, 'R'));
  });
  assert.equal(knocks, 3, `at ${when.map((s) => s.toFixed(2))}`);
  assert.ok(Math.abs(when[2]) < 0.1, `the last ${when[2]} s from it`);
  assert.ok(last < 0.3, 'leaning on his spade');
});

test('he takes his hat off to you, and there is a candle burning under it; the three on it are what he sends', () => {
  const T = { off: 0, hand: 9, ember: false, lit: 0, out: 9, back: 0 };
  const m = attack('corpsecandle', (o, s) => {
    const p = o.model.parts;
    const off = at(o, p.hat).distanceTo(at(o, p.head, 0, 8.3, 0));
    if (s > -0.6 && s < 0.6) T.off = Math.max(T.off, off);
    if (s > -0.3 && s < 0.6) T.hand = Math.min(T.hand, box(p.hat).distanceToPoint(palm(o, 'L').add(o.obj.position)));
    if (s > 0.1 && s < 0.6) T.ember = p.ember.visible && at(o, p.ember).distanceTo(at(o, p.head, ...CROWN)) < 0.01;
    const lit = p.flames.filter((f) => f.visible).length;
    if (s < 0) T.lit = Math.max(T.lit, lit);
    if (s > 0.2 && s < 0.6) T.out = Math.min(T.out, lit);
  });
  assert.ok(T.off > 2 && T.hand < 0.2, `it is ${T.off} m off his head and ${T.hand} m from his hand`);
  assert.ok(T.ember, 'the fourth is on his head');
  assert.ok(T.lit === 3 && T.out === 0, `${T.lit} lit and then ${T.out}`);
  run(m, 1.5);
  assert.ok(m.model.parts.flames.every((f) => f.visible) && !m.model.parts.ember.visible, 'lit again, and it is on');
});

test('left alone he measures you, bows, digs a sod and looks at it, and knocks on the lid, and is answered', () => {
  const G = [{ low: 9, high: 0 }, { off: 0, bow: 1 }, { in: 9, sod: 0, up: 0 }, { near: 9, ajar: 0 }];
  const see = [
    (m, h, g) => { if (h > 0.95) { const y = palm(m, 'L').y; g.low = Math.min(g.low, y); g.high = Math.max(g.high, y); } },
    (m, h, g) => { const p = m.model.parts; g.off = Math.max(g.off, at(m, p.hat).distanceTo(at(m, p.head, 0, 8.3, 0))); g.bow = Math.min(g.bow, way(p.body, 0, 1, 0).y); },
    (m, h, g) => { const p = m.model.parts; g.in = Math.min(g.in, point(m).y); if (p.sod.visible) { g.sod++; g.up = Math.max(g.up, at(m, p.sod).y); } },
    (m, h, g) => { const p = m.model.parts; g.near = Math.min(g.near, box(p.coffin).distanceToPoint(palm(m, 'L').add(m.obj.position))); g.ajar = Math.max(g.ajar, -p.lid.rotation.y); },
  ];
  see.forEach((look, n) => {
    const m = vane('idle');
    const every = until(m, n);
    run(m, every, { seen: () => { if (m.fighting?.one === GRAVEWRIGHT_KIND.habits[n]) look(m, m.fighting.habit || 0, G[n]); } });
  });
  assert.ok(G[0].low < 2 && G[0].high > 4, `his hand goes from ${G[0].low} to ${G[0].high} m`);
  assert.ok(G[1].off > 2 && G[1].bow < 0.8, JSON.stringify(G[1]));
  assert.ok(G[2].in < -0.3 && G[2].sod > 60 && G[2].up > 3, JSON.stringify(G[2]));
  assert.ok(G[3].near < 0.25 && G[3].ajar > 0.08, JSON.stringify(G[3]));
});

test('hard pressed, two arms come out of the coffin and hold the lid open', () => {
  const well = vane('chase');
  run(well, 3);
  assert.ok(!well.model.parts.deadL.visible && well.model.parts.lid.rotation.y > -0.1, 'well, he has nobody');
  const m = vane('chase', { hp: 0.4 });
  run(m, 3);
  const p = m.model.parts;
  assert.ok(p.deadL.visible && p.deadR.visible && p.lid.rotation.y < -0.3, `${p.lid.rotation.y}`);
  for (const k of ['L', 'R']) assert.ok(p[`dead${k}`].scale.x > 0.9, k);
});

test('dead, he plants his spade and hangs his hat on it, and they take him in, and shut the lid, and go down with him', () => {
  for (const side of [1, -1]) {
    const m = vane('chase');
    run(m, 0.8);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const T = {};
    let low = 9;
    run(m, 6.4, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('plants', way(p.hand, 0, 1, 0).y < -0.99 && point(m).y < -0.5);
      f('hangs', p.hat.visible && Math.abs(at(m, p.hat).x - at(m, p.hand).x) < 0.1 && Math.abs(at(m, p.hat).z - at(m, p.hand).z) < 0.1);
      f('stands', way(p.coffin, 0, 1, 0).y > 0.995 && box(p.coffin).min.y - m.y < 0.1 && at(m, p.coffin).z < -2);
      f('opens', p.lid.rotation.y < -1.2);
      f('has', 'opens' in T && p.deadL.visible && palmOf(m, p.deadForeL).distanceTo(at(m, p.armL)) < 1.4);
      f('shuts', 'has' in T && p.lid.rotation.y > -0.03);
      f('gone', 'shuts' in T && !p.hip.visible);
      f('lies', Math.abs(way(p.coffin, 0, 0, 1).y) > 0.97);
      f('under', 'lies' in T && (!p.coffin.visible || box(p.coffin).max.y - m.y < 0.05));
      f('out', 'shuts' in T && p.flames.every((q) => !q.visible));
      if (u > 0.2 && p.hip.visible) low = Math.min(low, ...['footL', 'footR'].map((k) => box(p[k]).min.y - m.y));
    } });
    const order = ['plants', 'hangs', 'stands', 'opens', 'has', 'shuts', 'gone', 'lies', 'under'];
    for (const k of [...order, 'out']) assert.ok(k in T, `side ${side}: ${k} of ${JSON.stringify(T)}`);
    order.forEach((k, i) => assert.ok(!i || T[k] >= T[order[i - 1]], `${order[i - 1]} and then ${k}: ${JSON.stringify(T)}`));
    assert.ok(low > -0.12, `his feet are ${low} m under the floor`);
    assert.ok(p.hat.visible && p.hand.visible, 'his hat is all there is of him');
    assert.ok(T.under < m.lasts && COFFIN.top > 0 && HAT.high > 0, `${m.lasts} s`);
  }
});
/** The end of one of the dead man's arms. */
function palmOf(m, fore) { return at(m, fore, 0, -9, 0); }
