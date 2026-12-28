import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { AXE, BLOCK, HASK_U as U, LIST } from '../src/entities/haskForm.js';
import { DONE, HASK_KIND } from '../src/entities/hask.js';
import { glance } from '../src/entities/beastMoves.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const HASK = 'hask';
const SK = GREAT_BOSSES[HASK].skills;
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Hask as World 1 drives him, with nothing round him but flat ground and a hunter. */
function hask(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, HASK, 0, 0);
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
  const m = hask('chase', how);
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
  const { every } = HASK_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (HASK_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The point (x, y, z) of `o`, in its own units, from where he stands. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
/** The middle of the head of his axe; and the outside of its two edges. */
const headOf = (m) => at(m, m.model.parts.hand, 0, AXE.head);
const edges = (m) => [-1, 1].map((k) => at(m, m.model.parts.hand, 0, AXE.head, k * AXE.wide));
const palm = (m, k) => at(m, m.model.parts[`hand${k}`], 0, k === 'L' && m.model.parts.fistL.visible ? -0.6 : -2.6, 0);
/** How far a point is from the nearest part of the haft. */
const haft = (m, v) => new THREE.Line3(at(m, m.model.parts.hand, 0, AXE.butt), at(m, m.model.parts.hand, 0, AXE.head)).closestPointToPoint(v, true, V()).distanceTo(v);
/** Where he takes hold of the axe that is in the block. */
const oldHaft = (m) => at(m, m.model.parts.block, ...BLOCK.haft[1]);

test('Hask wears the hood and the bridle, with the block on his back and his axe over his shoulder', () => {
  const [a, b] = [MONSTER_BUILDERS[HASK](), MONSTER_BUILDERS[HASK]()];
  const n = meshes(a.root).reduce((t, m) => t + m.geometry.index.count / 3, 0);
  assert.ok(n > 60000 && n < 80000, `${n} triangles`);
  assert.ok(!JOINT_TYPES.includes(HASK), 'his wrists and heels are his own');
  for (const k of ['jaw', 'peak', 'tail', 'noose', 'nooseEnd', 'block', 'skirts', 'seam', 'edges', 'stone', 'list', 'pull', 'fistL']) assert.ok(meshes(a.parts[k]).length, k);
  for (const k of ['seam', 'edges', 'stone', 'list', 'pull']) assert.ok(!a.parts[k].visible, `${k} is not to be seen until there is a reason`);
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(one.some((m) => m.material === a.fire) && a.fire !== b.fire, 'the light in him is his own');
  const m = hask('idle');
  run(m, 1);
  const tall = box(m.model.parts.peak).max.y;
  assert.ok(tall > 6.3 && tall < 7.6, `${tall} m to the top of his hood`);
  assert.ok(headOf(m).z < 0 && headOf(m).y > 4.6, 'the head of the axe is behind his shoulder');
  assert.ok(palm(m, 'L').distanceTo(at(m, m.model.parts.body, -6, 0, 9)) < 0.9, 'and his thumb is in his belt');
});

test('he lays the edge where it is to go, and looks along it, and lifts it, and it comes down there; and he has to pull it out', () => {
  const T = { laid: 0, high: 0, low: 9, left: 0, out: 0 };
  let mark = null;
  let hit = null;
  attack('execution', (m, s) => {
    const k = 1 + s / SK.execution.wind;
    const y = Math.min(...edges(m).map((v) => v.y));
    if (k > 0.31 && k < 0.4 && y < 0.45) { T.laid++; mark = headOf(m); }
    if (s < 0) T.high = Math.max(T.high, headOf(m).y - box(m.model.parts.peak).max.y);
    if (s > -0.02 && s < 0.2) { T.low = Math.min(T.low, y); hit = headOf(m); }
    if (s > 0.45 && s < 0.6) T.out = Math.max(T.out, y);
    if (s > -0.5 && s < 0.6) T.left = Math.max(T.left, haft(m, palm(m, 'L')));
  });
  assert.ok(T.laid > 3 && Math.hypot(mark.x - hit.x, mark.z - hit.z) < 1.4, `laid at ${mark?.toArray()}, struck at ${hit?.toArray()}`);
  assert.ok(T.high > 0.8, `the head of it is ${T.high} m over his hood`);
  assert.ok(T.low < 0 && T.low > -1.1 && hit.z > 5, `its edge is ${T.low} m from the floor, ${hit.z} m before him`);
  assert.ok(T.out > 0.6, `and out of it again, ${T.out} m`);
  assert.ok(T.left < 0.45, `his left hand comes ${T.left} m off it`);
});

test('the wide one goes from his right to his left, through what is before him, with the flat of it level', () => {
  const seen = [];
  let flat = 1;
  attack('wideswing', (m, s) => {
    if (s < -0.22 || s > 0.14) return;
    seen.push(headOf(m));
    if (Math.abs(headOf(m).x) < 3) flat = Math.min(flat, Math.abs(way(m.model.parts.hand, 1, 0, 0).y));
  });
  const [right, left, far] = [Math.max(...seen.map((v) => v.x)), Math.min(...seen.map((v) => v.x)), Math.max(...seen.map((v) => v.z))];
  assert.ok(right > 3.4 && left < -2.6 && far > 5, `from ${right} to ${left}, ${far} m before him`);
  assert.ok(flat > 0.8, `${flat}`);
  assert.ok(seen.every((v) => v.y > 1.2 && v.y < 5), 'at the height of a neck');
});

test('he has the block by the old axe, and it goes round over his head, and lands in the middle of the ring; and they let him down another', () => {
  const T = { hold: 0, over: 9, sides: new Set(), lands: null, gone: false, comes: 0 };
  const m = attack('blockthrow', (o, s) => {
    const { block, peak } = o.model.parts;
    const k = 1 + s / SK.blockthrow.wind;
    const v = at(o, block);
    if (k > 0.28 && k < 0.75) T.hold = Math.max(T.hold, palm(o, 'L').distanceTo(oldHaft(o)));
    if (k > 0.38 && k < 0.75) { T.over = Math.min(T.over, v.y - (box(peak).min.y - o.y)); T.sides.add(`${v.x > 0 ? 'right' : 'left'} ${v.z > 0 ? 'before' : 'behind'}`); }
    if (Math.abs(s) < 0.012) T.lands = v.clone();
    if (s > 0.1 && s < 0.4 && !block.visible) T.gone = true;
    if (s > 0.6 && s < 1.1 && v.z < 0 && v.y > 5 && o.model.parts.pull.visible) T.comes++;
  });
  assert.ok(T.hold < 0.6, `his hand is never more than ${T.hold} m from where he has it`);
  assert.ok(T.over > -0.6 && T.sides.size === 4, `${T.over} m over his brow, ${[...T.sides]}`);
  assert.ok(Math.abs(T.lands.z - SK.blockthrow.off) < 0.6 && T.lands.y < 1.6, `it lands ${T.lands.z} m off, ${T.lands.y} m up`);
  assert.ok(T.gone && T.comes > 5, JSON.stringify({ ...T, sides: 0 }));
  run(m, 1.4);
  const { block, pull } = m.model.parts;
  assert.ok(block.position.distanceTo(block.userData.kept.p) < 0.1 && !pull.visible, 'he has it on, and the chain has gone up again');
});

test('the chains come down when he pulls: he has the ring in his fist, and all of him goes down with it', () => {
  const T = { top: 0, end: 9, off: 0, hips: [0, 9] };
  attack('gallowsdrop', (m, s) => {
    const p = m.model.parts;
    const k = 1 + s / SK.gallowsdrop.wind;
    if (k < 0.4 || s > 0.3) return;
    const ring = at(m, p.pull, 0, -4.8);
    assert.ok(p.pull.visible, `it is there at ${s}`);
    T.off = Math.max(T.off, palm(m, 'L').distanceTo(ring));
    if (s < -0.3) { T.top = Math.max(T.top, ring.y); T.hips[0] = Math.max(T.hips[0], at(m, p.hip).y); }
    if (s > -0.03 && s < 0.1) { T.end = Math.min(T.end, ring.y); T.hips[1] = Math.min(T.hips[1], at(m, p.hip).y); }
  });
  assert.ok(T.off < 0.45, `his fist comes ${T.off} m off it`);
  assert.ok(T.top > 5.4 && T.end < T.top - 3, `from ${T.top} to ${T.end} m`);
  assert.ok(T.hips[1] < T.hips[0] - 0.4, `his hips go from ${T.hips[0]} to ${T.hips[1]} m`);
});

test('in the red wheel the axe goes twice all the way round him, at the end of his arms', () => {
  let [last, all, near, held] = [null, 0, 9, 0];
  attack('redwheel', (m, s) => {
    const v = headOf(m);
    const a = Math.atan2(v.x, v.z);
    if (s > -0.2 && s < SK.redwheel.strike) {
      if (last != null) { const d = a - last; all += Math.atan2(Math.sin(d), Math.cos(d)); }
      last = a;
      if (s > 0.05 && s < 0.7) { near = Math.min(near, Math.hypot(v.x, v.z)); held = Math.max(held, haft(m, palm(m, 'L'))); }
    }
  });
  assert.ok(Math.abs(Math.abs(all) - 4 * Math.PI) < 1.3, `${all / Math.PI} half turns`);
  assert.ok(near > 3.6 && held < 0.45, `${near} m out, his left hand ${held} m off it`);
});

test('left alone he hones the edge, reads his list, wipes his hands on himself, and makes sure of his neck', () => {
  const G = [{ off: 9, runs: 0, was: 0, down: 0 }, { long: 0, shut: 9 }, { high: 0, low: 9, off: 9 }, { off: 9, tips: [0, 0] }];
  const see = [
    (m, h, g) => {
      const p = m.model.parts;
      if (!p.stone.visible || h < 0.95) return;
      const q = at(m, p.stone);
      g.off = Math.min(g.off, Math.min(...[-7, -3, 0, 3, 7].map((d) => at(m, p.hand, 0, AXE.head + d, Math.sqrt((AXE.wide + 6) ** 2 - d * d) - 6).distanceTo(q))));
      const along = p.hand.worldToLocal(p.stone.getWorldPosition(V())).y;
      const up = along > g.was + 1e-4;
      if (up && !g.up) g.runs++;
      g.up = up;
      g.was = along;
    },
    (m, h, g) => { const p = m.model.parts; if (p.list.visible) { g.long = Math.max(g.long, at(m, p.list).y - at(m, p.list, 0, -LIST).y); g.shut = Math.min(g.shut, p.list.scale.y); } },
    (m, h, g) => { if (h > 0.95) { const v = palm(m, 'L'); const b = m.model.parts.body; g.off = Math.min(g.off, box(m.model.parts.body).distanceToPoint(v.clone().add(m.obj.position))); const y = b.worldToLocal(v.add(m.obj.position)).y / U; g.high = Math.max(g.high, y); g.low = Math.min(g.low, y); } },
    (m, h, g) => { if (h < 0.95) return; const p = m.model.parts; g.off = Math.min(g.off, palm(m, 'L').distanceTo(at(m, p.head, -4.6, 2, 2))); const x = way(p.head, 0, 1, 0).x; g.tips = [Math.min(g.tips[0], x), Math.max(g.tips[1], x)]; },
  ];
  see.forEach((look, n) => {
    const m = hask('idle');
    const every = until(m, n);
    run(m, every, { seen: () => { if (m.fighting?.one === HASK_KIND.habits[n]) look(m, m.fighting.habit || 0, G[n]); } });
  });
  assert.ok(G[0].off < 0.7 && G[0].runs >= 4, JSON.stringify(G[0]));
  assert.ok(G[1].long > 1.9 && G[1].shut < 0.1, JSON.stringify(G[1]));
  assert.ok(G[2].high > 5 && G[2].low < -2 && G[2].off < 0.15, JSON.stringify(G[2]));
  assert.ok(G[3].off < 0.6 && G[3].tips[0] < -0.24 && G[3].tips[1] > 0.24, JSON.stringify(G[3]));
});

test('hard pressed, his head is not altogether on, and there is a light under it, and along his axe', () => {
  const well = hask('chase');
  run(well, 2);
  assert.ok(!well.model.parts.seam.visible && !well.model.parts.edges.visible, 'well, it stays where it is');
  const m = hask('chase', { hp: 0.4 });
  let [lo, hi] = [99, 0];
  run(m, 2);
  run(m, 3, { seen: () => { const y = m.model.parts.head.position.y / U; lo = Math.min(lo, y); hi = Math.max(hi, y); } });
  const { seam, edges: hot } = m.model.parts;
  assert.ok(seam.visible && hot.visible && lo > 15.4 && hi - lo > 0.2, `between ${lo} and ${hi}`);
  assert.ok(hi < 19, 'but he has not lost it');
});

test('dead, he sets down the block and kneels to it, and the axe does the rest', () => {
  for (const side of [1, -1]) {
    const m = hask('chase');
    run(m, 0.8);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [1] });
    const p = m.model.parts;
    const T = {};
    let low = 9;
    let on = 0;
    run(m, 6, { seen: () => {
      const u = m.deadT;
      const f = (k, ok) => { if (!(k in T) && ok) T[k] = +u.toFixed(2); };
      f('plants', way(p.hand, 0, 1, 0).y > 0.98 && Math.abs(at(m, p.hand, 0, AXE.butt).y) < 0.4 && haft(m, palm(m, 'R')) > 0.5);
      f('sets', box(p.block).min.y - m.y < 0.06 && at(m, p.block).z > 2.4 && way(p.block, 0, 1, 0).y > 0.99);
      f('kneels', 'sets' in T && ['kneeL', 'kneeR'].every((k) => box(p[k]).min.y - m.y < 0.2));
      f('bows', 'kneels' in T && box(p.block).distanceToPoint(at(m, p.head).add(m.obj.position)) < 0.5);
      f('rises', 'kneels' in T && at(m, p.hand, 0, AXE.butt).y > 3);
      f('falls', 'rises' in T && Math.min(...edges(m).map((v) => v.y)) < 1.5);
      f('off', 'falls' in T && at(m, p.head).distanceTo(at(m, p.body, 0, 15.2, 2)) > 1);
      f('rests', 'off' in T && u >= DONE.rolls && box(p.head).min.y - m.y < 0.15);
      f('out', 'rests' in T && m.model.fire.color.r < 0.1);
      if (u > 0.2) low = Math.min(low, ...['footL', 'footR', 'kneeL', 'kneeR'].map((k) => box(p[k]).min.y - m.y));
      if ('falls' in T) on = Math.max(on, Math.abs(headOf(m).x));
    } });
    const order = ['plants', 'sets', 'kneels', 'bows', 'rises', 'falls', 'off', 'rests', 'out'];
    for (const k of order) assert.ok(k in T, `side ${side}: ${k} of ${JSON.stringify(T)}`);
    order.forEach((k, i) => assert.ok(!i || T[k] >= T[order[i - 1]], `${order[i - 1]} and then ${k}: ${JSON.stringify(T)}`));
    assert.ok(low > -0.12, `he is ${low} m under the floor`);
    assert.ok(on < 0.6, `it is ${on} m off the middle of the block`);
    assert.ok(box(p.head).min.y - m.y > -0.15, `his head is ${box(p.head).min.y - m.y} m off the floor`);
    assert.ok(T.out < m.lasts, `${m.lasts} s`);
  }
});
