import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { GREAT_KITS } from '../src/data/greatKits.js';
import { glance } from '../src/entities/beastMoves.js';
import { DONE, HATCH, LEGS, LISTENS, MEASURES, MITES, rowAt, SNARED, SPAT, SUNG, WEAVES, WHETS } from '../src/entities/ysmera.js';
import { SNARE, WEB, YS, YS_U as U } from '../src/entities/ysmeraForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const YSMERA = 'ysmera';
const { skills: SK, scale: BIG } = GREAT_BOSSES[YSMERA];
const DT = 1 / 60;
// She keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Ysmera as World 1 drives her, with nothing round her but flat ground and a hunter. */
function mother(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, YSMERA, 0, 0);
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
function attack(name, seen, { goes = 0, ...how } = {}) {
  const m = mother('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.4]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed: state === name ? goes / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs her on to the first stretch in which the habit `n` is what she does, by the dice every screen throws: they are five seconds ahead of her. */
const EVERY = 14;
function until(m, n) {
  let from = EVERY;
  while (Math.floor(glance(m, from + 0.1, EVERY).what * 0.999 * 5) !== n) from += EVERY;
  run(m, from - 5 - m.t);
  return EVERY;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The lowest there is of her to be seen: of the many that are drawn at once, by their own corners. */
const lowest = (m) => Math.min(...meshes(m.model.root).filter(shown).map((o) => {
  if (!o.isInstancedMesh) return box(o).min.y;
  const { array: a } = o.geometry.attributes.position;
  let low = 9;
  for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, W);
    if (Math.abs(W.determinant()) < 1e-6) continue;
    const e = W.premultiply(o.matrixWorld).elements;
    for (let k = 0; k < a.length; k += 3) low = Math.min(low, e[1] * a[k] + e[5] * a[k + 1] + e[9] * a[k + 2] + e[13]);
  }
  return low;
}));
/** The point (x, y, z) of `o`, in its own units, from where she stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const W = new THREE.Matrix4();
/** The point (x, y, z) of the `i`th of many; and whether it is there at all. */
const of = (m, o, i, x = 0, y = 0, z = 0) => { o.getMatrixAt(i, W); return o.localToWorld(V(x, y, z).multiplyScalar(U).applyMatrix4(W)).sub(m.obj.position); };
const there = (o, i) => { o.getMatrixAt(i, W); return Math.abs(W.determinant()) > 1e-6; };
const flat = (v, x = 0, z = 0) => Math.hypot(v.x - x, v.z - z);
const parts = (m) => m.model.parts;
/** The point of her leg `i`: the two in front are scythes. */
const toe = (m, i) => (i < 2 ? at(m, parts(m).blades[i], YS.blade, 0, 0) : of(m, m.model.legs[2][0], i, YS.claw, 0, 0));
const hip = (m, i) => of(m, m.model.legs[0][0], i);
const palm = (m, i) => of(m, m.model.palms[2][0], i, YS.palm.hand - 0.6, 0, 0);
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** How far round her face is open, 0 when it is shut. */
const face = (m) => (parts(m).masks[0].rotation.y - parts(m).masks[1].rotation.y) / 2;
const spun = (m) => at(m, parts(m).belly, ...YS.spin);

test('Ysmera stands on eight points, two of them scythes, with her loom on her back and a face that is shut', () => {
  const [a, b] = [MONSTER_BUILDERS[YSMERA](), MONSTER_BUILDERS[YSMERA]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(YSMERA), 'she has no wrists for the shared joints');
  for (const k of ['body', 'head', 'belly', 'loom', 'row', 'shuttle', 'glob']) assert.ok(meshes(a.parts[k]).length, k);
  for (const k of ['masks', 'fangs', 'train', 'blades']) assert.ok(a.parts[k].length === 2 && a.parts[k].every((o) => meshes(o).length), k);
  assert.deepEqual([a.legs[0][0].count, a.mites[0].count, a.eggs[0].count], [LEGS, MITES, YS.eggs.length * 2]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length === 0, 'the carving is shared');
  assert.ok(a.fire !== b.fire && a.woven !== b.woven, 'each has her own light');
  const m = mother('idle');
  run(m, 1);
  const p = parts(m);
  assert.ok([p.glob, ...m.model.web, ...m.model.snares, ...m.model.mites].every((o) => !o.visible), 'and she has nothing out');
  for (let i = 0; i < LEGS; i++) {
    const v = toe(m, i);
    assert.ok(Math.abs(v.y) < 0.08 && v.x * (i % 2 ? -1 : 1) > 2.4, `point ${i} is on the floor, on its own side: ${v.toArray()}`);
  }
  assert.ok(toe(m, 0).z > 9 && toe(m, 6).z < -5, 'the scythes reach out before her');
  assert.ok(at(m, p.head).z > 2 && at(m, p.loom).z < 0 && at(m, p.loom, 0, YS.cloth.y, 0).y > at(m, p.head).y + 1.4, 'her loom is on her back');
  assert.ok(face(m) < 0.05, `her face is shut: ${face(m)}`);
  assert.ok(palm(m, 0).distanceTo(palm(m, 1)) > 1.2 && palm(m, 0).distanceTo(at(m, p.head)) < 4, 'she has her hands before her mouth, and room for a thread between them');
});

test('a point that is put down stays where it is until it is lifted, and four stand while four go', () => {
  for (const hp of [1, 0.4]) for (const [state, speed] of [['wander', 1.2], ['chase', 3.7]]) {
    const m = mother(state, { hp });
    run(m, 1, { speed });
    let was = null;
    const T = { slid: 0, stood: 9, low: 9, went: new Set(), out: 0 };
    run(m, 3, { speed, seen: () => {
      const now = each(LEGS, (i) => toe(m, i).add(m.obj.position));
      T.low = Math.min(T.low, ...now.map((v) => v.y));
      const down = now.map((v) => v.y < 0.08);
      T.stood = Math.min(T.stood, down.filter(Boolean).length);
      if (was) now.forEach((v, i) => { if (down[i] && was[i].y < 0.08) T.slid = Math.max(T.slid, flat(v, was[i].x, was[i].z)); if (!down[i]) T.went.add(i); });
      was = now;
      for (let i = 0; i < LEGS; i++) T.out = Math.max(T.out, now[i].distanceTo(hip(m, i).add(m.obj.position)));
    } });
    const how = `${state} at ${hp}`;
    assert.ok(T.slid < 0.06, `${how}: ${T.slid} m in a frame`);
    assert.ok(T.stood >= 4 && T.went.size === LEGS, `${how}: ${T.stood} of them stand, and ${T.went.size} of them go`);
    assert.ok(T.low > -0.05 && T.out < (YS.femur + YS.tibia + YS.blade) * U * BIG, `${how}: ${T.low}, ${T.out} m`);
  }
});

test('turning where she stands she goes round point by point, and none is left on the other side of her', () => {
  const m = mother('chase');
  run(m, 0.8);
  const T = { off: 9, up: 0 };
  let i = 0;
  run(m, 4, { seen: () => {
    m.yaw = Math.min(Math.PI, (i++ / 60) * 1.2);
    if (i % 5) return;
    for (let n = 0; n < LEGS; n++) { const v = toe(m, n).applyAxisAngle(V(0, 1, 0), -m.obj.rotation.y); T.off = Math.min(T.off, v.x * (n % 2 ? -1 : 1)); }
    T.up = Math.max(T.up, each(LEGS, (n) => toe(m, n).y).filter((y) => y > 0.1).length);
  } });
  assert.ok(T.off > 0.2, `${T.off}`);
  assert.ok(T.up > 0 && T.up <= 4, `${T.up} at once`);
});

test('at the Fang Strike she goes up with her face open, and comes down with both scythes and her fangs in the mark', () => {
  const { off, r } = SK.fangstrike;
  const T = { up: 0, high: 0, open: 0, down: 9, far: 0, fang: 9, on: 0 };
  attack('fangstrike', (m, s) => {
    const h = at(m, parts(m).head).y;
    if (s < 0) { T.up = Math.max(T.up, h); T.high = Math.max(T.high, Math.min(toe(m, 0).y, toe(m, 1).y)); T.open = Math.max(T.open, face(m)); }
    if (s < 0.06 || s > 0.3) return;
    T.on++;
    T.down = Math.min(T.down, h);
    for (const i of [0, 1]) { const v = toe(m, i); assert.ok(Math.abs(v.y) < 0.12, `scythe ${i} is in the floor: ${v.y}`); T.far = Math.max(T.far, flat(v, 0, off)); }
    for (const f of parts(m).fangs) { const v = at(m, f); T.far = Math.max(T.far, flat(v, 0, off)); T.fang = Math.min(T.fang, box(f).min.y); }
  });
  assert.ok(T.on > 10 && T.up > T.down + 4 && T.high > 11, `from ${T.up} m to ${T.down}, her scythes from ${T.high}`);
  assert.ok(T.open > 1.2, `her face is open: ${T.open}`);
  assert.ok(T.far < r, `all of it within ${r} m of the middle of the mark: ${T.far}`);
  assert.ok(T.fang < 0.3 && T.fang > -0.5, `and her fangs are at the floor: ${T.fang}`);
});

test('at the Leg Scythe they go out as wide as the mark and across each other, over the floor', () => {
  const { w } = SK.legscythe;
  const T = { wide: 0, low: 9, high: 0, over: 9, fore: 0 };
  attack('legscythe', (m, s) => {
    const [l, r] = [toe(m, 0), toe(m, 1)];
    if (s < 0) T.wide = Math.max(T.wide, l.x - r.x);
    if (s > 0.02 && s < 0.4) { T.low = Math.min(T.low, l.y, r.y); T.high = Math.max(T.high, l.y, r.y); T.fore = Math.max(T.fore, l.z, r.z); }
    if (s > 0.1 && s < 0.4) T.over = Math.min(T.over, r.x - l.x);
  });
  assert.ok(T.wide > w, `${T.wide} m from one to the other, for ${w}`);
  assert.ok(T.over > 5, `and past each other: ${T.over}`);
  assert.ok(T.low > 0.4 && T.high < 3.2, `at the height of a hunter: ${T.low} to ${T.high}`);
  assert.ok(T.fore > 8, `out before her: ${T.fore}`);
});

test('for the Skitter she lies down on the floor, and goes over all of it with every foot under her', () => {
  const T = { low: 9, stood: 9, trod: 0, out: 0, off: 9 };
  const { lunge } = SK.skitter;
  const still = mother('chase');
  run(still, 1);
  let from = null;
  const m = attack('skitter', (o, s) => {
    if (s < 0) { T.low = Math.min(T.low, at(o, parts(o).body).y); from = o.weaver.trod; return; }
    if (s > SK.skitter.strike) return;
    T.trod = o.weaver.trod - from;
    T.stood = Math.min(T.stood, each(LEGS, (i) => toe(o, i).y).filter((y) => y < 0.1).length);
    for (let i = 2; i < LEGS; i++) { T.out = Math.max(T.out, toe(o, i).distanceTo(hip(o, i))); T.off = Math.min(T.off, toe(o, i).x * (i % 2 ? -1 : 1)); }
  }, { goes: lunge });
  assert.ok(T.low < at(still, parts(still).body).y - 1.4, `down to ${T.low}`);
  assert.ok(m.z > lunge - 0.2 && T.trod > 14, `${T.trod} steps in ${m.z} m`);
  assert.ok(T.stood >= 2 && T.off > 0.5, `${T.stood} on the floor`);
  assert.ok(T.out < (YS.femur + YS.tibia + YS.claw) * U * BIG, `and none is left behind: ${T.out} m`);
});

test('for the Web Cannon the back of her goes under and points at you, and the web lies on the mark, as wide as it', () => {
  const { off, r, wind } = SK.webcannon;
  const T = { fore: -9, flew: 0, from: 9, to: 9, at: 0, size: 0, on: 0 };
  let first = true;
  const m = attack('webcannon', (o, s) => {
    const { glob } = parts(o);
    if (s < -SPAT.from * wind) { T.fore = Math.max(T.fore, spun(o).z); assert.ok(!glob.visible, 'not yet'); }
    if (glob.visible) {
      assert.ok(s < 0.02, 'it has landed');
      T.flew++;
      if (first) { T.from = at(o, glob).distanceTo(spun(o)); first = false; }
      T.to = flat(at(o, glob), 0, off);
    }
    const [web] = o.model.web;
    if (!web.visible || s < 0.4 || s > 1) return;
    T.on++;
    const mid = of(o, web, 0);
    T.at = Math.max(T.at, flat(mid, 0, off), Math.abs(mid.y));
    T.size = Math.max(T.size, ...each(8, (i) => of(o, web, i, 0, 0, WEB).distanceTo(of(o, web, i))));
  });
  assert.ok(T.fore > 3, `what she spins with is before her: ${T.fore}`);
  assert.ok(T.flew > 12 && T.from < 1.4 && T.to < 1.2, `it goes from there ${T.from} to there ${T.to}, in ${T.flew} frames`);
  assert.ok(T.on > 20 && T.at < 0.3 && Math.abs(T.size - r) < 0.5, `${T.size} m, for ${r}, ${T.at} off its middle`);
  run(m, SPAT.sinks[1]);
  assert.ok(m.model.web.every((o) => !o.visible), 'and it is gone again');
});

test('at the Thread Snare six threads can be seen in the floor before they jump, along the marks and to the ends of them', () => {
  const { arms, l } = SK.threadsnare;
  const T = { early: 0, all: 0, far: 0, off: 0, seen: 0, rose: 0, flat: 0, up: 0 };
  const m = attack('threadsnare', (o, s) => {
    const [list] = o.model.snares;
    if (!list.visible) return;
    const count = each(list.count, (i) => there(list, i)).filter(Boolean).length;
    if (s < -0.8 && s > -1) T.early = Math.max(T.early, count);
    if (s < 0) T.flat = Math.max(T.flat, ...each(list.count, (i) => (there(list, i) ? of(o, list, i).y : 0)));
    if (s < -0.1 || s > 0.3) return;
    T.all = Math.max(T.all, count);
    if (s < 0.05) return;
    T.up = Math.max(T.up, Math.min(toe(o, 0).y, toe(o, 1).y));
    const lines = GREAT_KITS.ysmera.lines('threadsnare', 0);
    lines.forEach((yaw, n) => {
      const end = of(o, list, n * 5 + 4, 0, 0, SNARE / 2);
      T.far = Math.max(T.far, Math.abs(flat(end) - l));
      const a = Math.atan2(end.x, end.z) - yaw;
      T.off = Math.max(T.off, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))));
      T.rose = Math.max(T.rose, of(o, list, n * 5 + 2).y);
    });
    T.seen++;
  });
  assert.ok(T.early > 0 && T.early < T.all && T.all === arms * 5, `${T.early} of them first, then ${T.all}`);
  assert.ok(T.flat < 0.2 && T.rose > 0.7, `in the floor ${T.flat}, and up ${T.rose}`);
  assert.ok(T.seen > 10 && T.far < 0.8 && T.off < 0.05, `${T.far} m off the end, ${T.off} off the line`);
  assert.ok(T.up > 11, `she has them up with both scythes: ${T.up}`);
  run(m, SNARED.sinks[1]);
  assert.ok(m.model.snares.every((o) => !o.visible), 'and they are gone');
});

test('at the Broodburst she sits down hard, and what comes up out of the floor keeps to the ring', () => {
  const { r0, r } = SK.broodburst;
  const T = { up: 0, down: 9, near: 99, far: 0, hop: 0, on: 0, out: 0, full: 0 };
  const m = attack('broodburst', (o, s) => {
    const y = at(o, parts(o).body).y;
    if (s < 0) T.up = Math.max(T.up, y); else if (s < 0.4) T.down = Math.min(T.down, y);
    const [list] = o.model.mites;
    if (!list.visible) return;
    assert.ok(s > -0.12, `not before the blow: ${s}`);
    for (let i = 0; i < MITES; i++) {
      const v = of(o, list, i);
      if (s > 0.02 && s < 0.8) { T.near = Math.min(T.near, flat(v)); T.far = Math.max(T.far, flat(v)); }
      if (s < HATCH.lands) T.hop = Math.max(T.hop, v.y);
      if (s > HATCH.lands + 0.03 && s < 0.8) T.on = Math.max(T.on, Math.abs(v.y));
    }
    T.out++;
  });
  assert.ok(T.up > T.down + 3, `from ${T.up} to ${T.down}`);
  assert.ok(T.out > 40 && T.near > r0 && T.far < r, `${T.near} to ${T.far} m, for ${r0} to ${r}`);
  assert.ok(T.hop > 1.6 && T.on < 0.1, `they leap ${T.hop} and stand at ${T.on}`);
  run(m, HATCH.goes[1]);
  assert.ok(m.model.mites.every((o) => !o.visible), 'and they are gone');
});

test('for the Loom Song her hind legs are on the loom, and the strings go down the five marks to the end of them', () => {
  const { arms, l } = SK.loomsong;
  const T = { on: 9, frames: 0, far: 0, off: 0, open: 0, after: 0 };
  const lines = GREAT_KITS.ysmera.lines('loomsong', 0);
  assert.equal(lines.length, arms);
  attack('loomsong', (m, s) => {
    if (s > -0.3 && s < 0.6) for (const i of [6, 7]) { const v = toe(m, i); const c = at(m, parts(m).loom, 0, YS.cloth.y, (YS.cloth.row + YS.cloth.front) / 2); T.on = Math.min(T.on, 3 - v.distanceTo(c)); }
    const { thread } = m.model;
    const ends = each(arms * 3, (n) => 3 + n * 6 + 5).filter((i) => there(thread, i));
    if (s < 0) assert.equal(ends.length, 0, 'not before she sings');
    if (s > SUNG.off + 0.2) T.after = Math.max(T.after, ends.length);
    if (s < SUNG.out + 0.05 || s > 0.7) return;
    T.frames++;
    T.open = Math.max(T.open, face(m));
    assert.equal(ends.length, arms * 3);
    ends.forEach((i, n) => {
      thread.getMatrixAt(i, W);
      const v = thread.localToWorld(V(0, 1, 0).applyMatrix4(W)).sub(m.obj.position);
      const yaw = lines[Math.floor(n / 3)];
      T.far = Math.max(T.far, Math.abs(v.x * Math.sin(yaw) + v.z * Math.cos(yaw) - l));
      T.off = Math.max(T.off, Math.abs(v.x * Math.cos(yaw) - v.z * Math.sin(yaw)));
    });
  }, { hp: 0.4 });
  assert.ok(T.on > 0, `both of them are on it: ${3 - T.on} m from the middle`);
  assert.ok(T.frames > 20 && T.far < 0.4 && T.off < SK.loomsong.w / 2, `${T.far} m off the end, ${T.off} to the side`);
  assert.ok(T.open > 1.2 && T.after === 0, `her face is open ${T.open}, and it is quiet after`);
});

test('left alone she is at her row and never done with it, or measures a thread, or whets a scythe, or listens', () => {
  assert.ok(rowAt(0.55) > 0.85 && Math.max(...each(101, (i) => rowAt(i / 100))) < 0.95 && rowAt(0.95) < 0.2, 'nearly all the way, and out again');
  const seen = {};
  for (const [name, n] of Object.entries({ weaves: WEAVES, measures: MEASURES, whets: WHETS, listens: LISTENS })) {
    const m = mother('idle');
    const T = (seen[name] = { row: 0, hands: 0, blade: 9, eyes: 9, loom: 9, fore: 0, low: 9 });
    let i = 0;
    run(m, until(m, n), { seen: () => {
      T.row = Math.max(T.row, m.weaver.row);
      T.hands = Math.max(T.hands, palm(m, 0).distanceTo(palm(m, 1)));
      T.blade = Math.min(T.blade, toe(m, 1).distanceTo(at(m, parts(m).head, 4, -4, 13)));
      T.loom = Math.min(T.loom, toe(m, 6).distanceTo(at(m, parts(m).loom, 0, YS.cloth.y, YS.cloth.row)));
      T.eyes = Math.min(T.eyes, m.weaver.eyes);
      T.fore = Math.max(T.fore, Math.min(toe(m, 0).z, toe(m, 1).z));
      if (!(i++ % 9)) T.low = Math.min(T.low, lowest(m));
    } });
    assert.ok(T.low > -0.05, `${name}: ${T.low}`);
  }
  const { weaves, measures, whets, listens } = seen;
  assert.ok(weaves.row > 0.85 && weaves.row < 0.95 && weaves.loom < 2, `the row is ${weaves.row} done, and her feet ${weaves.loom} m from it`);
  for (const [k, T] of Object.entries(seen)) if (k !== 'weaves') assert.ok(T.row < 0.3 && T.loom > 4, `${k}: she is not at it, ${T.row}`);
  assert.ok(measures.hands > weaves.hands + 0.4, `a thread ${measures.hands} m long`);
  assert.ok(whets.blade < 1 && weaves.blade > 3, `a scythe to her mouth: ${whets.blade}`);
  assert.ok(listens.eyes < 0.3 && weaves.eyes > 0.4, `her eyes shut: ${listens.eyes}`);
});

test('struck she gives, with her scythes up before her face; and under half health it does not shut again', () => {
  const m = mother('chase');
  run(m, 1.5);
  const was = at(m, parts(m).head);
  m.flashDir = { x: 0, z: -1 };
  m.hitT = 0.34;
  const T = { gave: 0, up: 0 };
  run(m, 0.6, { seen: () => { T.gave = Math.max(T.gave, was.z - at(m, parts(m).head).z); T.up = Math.max(T.up, Math.min(toe(m, 0).y, toe(m, 1).y)); } });
  assert.ok(T.gave > 0.6 && T.up > 5, `${T.gave} m, and up ${T.up}`);
  const [well, ill] = [mother('chase'), mother('chase', { hp: 0.4 })];
  for (const o of [well, ill]) run(o, 3);
  assert.ok(face(well) < 0.05 && face(ill) > 0.25, `${face(well)}, and then ${face(ill)}`);
});

test('whatever she does nothing of her goes through the floor, but the ends of her fangs', () => {
  for (const hp of [1, 0.4]) {
    for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 3.7]]) {
      const m = mother(state, { hp });
      let [low, i] = [9, 0];
      run(m, 3, { speed, seen: () => { if (!(i++ % 6)) low = Math.min(low, lowest(m)); } });
      assert.ok(low > -0.05, `${state} at ${hp}: ${low}`);
    }
    for (const name of Object.keys(SK)) {
      let [low, i] = [9, 0];
      attack(name, (m) => {
        if (i++ % 5) return;
        // (Her brood goes back into it.)
        const out = m.model.mites.map((o) => o.visible);
        for (const o of m.model.mites) o.visible = false;
        low = Math.min(low, lowest(m));
        m.model.mites.forEach((o, n) => { o.visible = out[n]; });
      }, { hp, goes: SK[name].lunge || 0 });
      assert.ok(low > (name === 'fangstrike' ? -0.45 : -0.2), `${name} at ${hp}: ${low}`);
    }
  }
});

test('struck down she finishes the row, her face shuts, her eyes go out one by one, and she is folded up', () => {
  for (const hp of [1, 0.3]) for (const side of [1, -1]) {
    const m = mother('chase', { hp });
    run(m, 1.2);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [], keepBody: true });
    const { parts: p, fire, bright } = m.model;
    const T = { low: 9, jump: 0, row: 0, back: 0 };
    let [u, was, row] = [0, null, 0];
    const eyesOut = [];
    run(m, DONE.gone + 0.1, { seen: () => {
      u += DT;
      if (u > DONE.gone) return;
      if (Math.round(u / DT) % 5 === 0) T.low = Math.min(T.low, lowest(m));
      const now = [at(m, p.body), at(m, p.head), at(m, p.loom), ...each(LEGS, (i) => toe(m, i))];
      if (was && u > 0.05) T.jump = Math.max(T.jump, ...now.map((v, i) => v.distanceTo(was[i])));
      was = now;
      if (u > 0.1) T.back = Math.max(T.back, row - m.weaver.row);
      row = m.weaver.row;
      const nears = (t) => Math.abs(u - t) < DT / 2;
      if (nears(0.3)) { T.cry = face(m); T.high = at(m, p.body).y; }
      if (nears(DONE.gives[1] + 0.1)) { T.down = at(m, p.body).y; T.wide = toe(m, 2).x - toe(m, 3).x; T.begun = row; }
      if (nears(1.8)) T.on = Math.max(...[6, 7].map((i) => toe(m, i).distanceTo(at(m, p.loom, 0, YS.cloth.y, YS.cloth.row))));
      if (nears(DONE.weaves[1] + 0.05)) { T.done = row; T.told = bright.color.r; }
      if (u > DONE.blinks[0] - 0.05 && u < DONE.blinks[1] + 0.05) eyesOut.push(each(m.model.eyes.count, (i) => { m.model.eyes.getMatrixAt(i, W); return V().setFromMatrixScale(W).y < 0.03; }).filter(Boolean).length);
      if (nears(DONE.gone - 0.1)) { T.shut = face(m); T.folded = toe(m, 2).x - toe(m, 3).x; T.light = Math.max(fire.color.r, bright.color.r); }
    } });
    const how = `at ${hp}, ${side}`;
    assert.ok(T.cry > 1 && T.high > T.down + 3, `${how}: she cries out ${T.cry}, and goes down from ${T.high} to ${T.down}`);
    assert.ok(T.wide > 16, `${how}: her legs go from under her: ${T.wide}`);
    assert.ok(T.on < 2.4 && T.begun < 0.6 && T.done > 0.999 && T.back < 1e-6, `${how}: her feet ${T.on} m from the loom, the row from ${T.begun} to ${T.done}`);
    assert.ok(T.told > 0.9, `${how}: and it is alight ${T.told}`);
    assert.ok(eyesOut[0] === 0 && eyesOut.at(-1) === m.model.eyes.count && new Set(eyesOut).size > 5, `${how}: ${eyesOut}`);
    assert.ok(T.shut < 0.03 && T.folded < T.wide * 0.4 && T.light < 0.15, `${how}: shut ${T.shut}, folded ${T.folded}, light ${T.light}`);
    assert.ok(T.low > -0.12, `${how}: nothing through the floor: ${T.low}`);
    assert.ok(T.jump < 1.6, `${how}: and nothing jumps: ${T.jump}`);
  }
});

test('one first seen in the middle of a blow comes into it by degrees', () => {
  const [all, late] = [mother('chase'), mother('chase', { id: 'm1' })];
  run(all, 0.7);
  const wind = SK.fangstrike.wind;
  all.stateN++;
  all.applyServerAnimState('fangstrikewind');
  run(all, wind * 0.8);
  late.applyServerAnimState('fangstrikewind');
  late.t = wind * 0.8;
  let was = null;
  let jump = 0;
  run(late, wind * 0.2, { seen: () => { const v = at(late, parts(late).head); if (was) jump = Math.max(jump, v.distanceTo(was)); was = v; } });
  assert.ok(jump < 0.6, `${jump} m in a frame`);
});
