import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { DONE, flown, HELD, KEYS, LEGS, LET, NEEDLES, OLETHA_KIND, RINGS, SPINS, TOLD, webHigh } from '../src/entities/oletha.js';
import { DISTAFF, OLE_U as U, RIDER, RING, SPINDLE } from '../src/entities/olethaForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const OLETHA = 'oletha';
const { skills: SK, scale: BIG } = GREAT_BOSSES[OLETHA];
const DT = 1 / 60;
// She keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Mother Oletha as World 1 drives her, with nothing round her but flat ground and a hunter. */
function abbess(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, OLETHA, 0, 0);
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
  const m = abbess('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.4]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed: state === name ? goes / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs her on to the first stretch in which the habit `n` is what she does, by the dice every screen throws. */
function until(m, n) {
  const { every } = OLETHA_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (OLETHA_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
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
/** The end of its leg `i`, and where that leg begins. */
const toe = (m, i) => of(m, m.model.bones[2][0], i, RIDER.claw, 0, 0);
const hip = (m, i) => of(m, m.model.bones[0][0], i);
const wool = (m) => at(m, m.model.parts.hand, 0, DISTAFF.high, 0);
/** How long the thread `i` is, and its two ends. */
const strung = (m, i) => { const o = m.model.thread; o.getMatrixAt(i, W); const [a, b] = [0, 1].map((y) => o.localToWorld(V(0, y, 0).applyMatrix4(W)).sub(m.obj.position)); return there(o, i) ? { a, b, long: a.distanceTo(b) } : { a, b, long: 0 }; };

test('Mother Oletha is wound up to the hips with her feet off the floor, and what is on her back has six legs', () => {
  const [a, b] = [MONSTER_BUILDERS[OLETHA](), MONSTER_BUILDERS[OLETHA]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(OLETHA), 'her wrists and ankles are her own');
  for (const k of ['bound', 'habit', 'stole', 'veil', 'crown', 'jaw', 'sleeveL', 'sleeveR', 'rider', 'spindle', 'sword']) assert.ok(meshes(a.parts[k]).length, k);
  assert.deepEqual([a.bones[0][0].count, a.needles[0].count, a.rings[0].count], [LEGS, NEEDLES, RINGS]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(a.fire !== b.fire, 'each has her own light');
  const m = abbess('idle');
  run(m, 0.8);
  const p = m.model.parts;
  assert.ok([...m.model.webs, ...m.model.bonds, ...m.model.needles, ...m.model.rings].every((o) => !o.visible), 'and she has nothing out');
  assert.ok(box(p.hip).min.y > 0.4, `${box(p.hip).min.y} m off the floor`);
  for (let i = 0; i < LEGS; i++) {
    const v = toe(m, i);
    assert.ok(Math.abs(v.y) < 0.03 && flat(v) > 2.4 && v.x * (i % 2 ? -1 : 1) > 0, `foot ${i} is on the floor, on its own side: ${v.toArray()}`);
    assert.ok(flat(hip(m, i)) < 1.6 && hip(m, i).z < 0, `and its leg begins behind her: ${hip(m, i).toArray()}`);
  }
  assert.ok(at(m, p.rider).z < -0.6 && at(m, p.rider).y > 3 && at(m, p.rider).y < at(m, p.head).y, `it is on her back: ${at(m, p.rider).toArray()}`);
  assert.ok(way(p.hand, 0, 1, 0).y > 0.95, 'the distaff stands up');
  assert.ok(at(m, p.spindle).y < at(m, p.handL).y - 0.4 && flat(at(m, p.spindle), at(m, p.handL).x, at(m, p.handL).z) < 0.7, 'and the spindle hangs from her other hand');
});

test('a foot of it that is put down stays where it is until it is lifted, three stand while three go, and hers never touch', () => {
  for (const hp of [1, 0.4]) for (const [state, speed] of [['wander', 1.2], ['chase', 3.4]]) {
    const m = abbess(state, { hp });
    run(m, 1, { speed });
    let was = null;
    const T = { slid: 0, stood: 9, low: 9, went: new Set(), hers: 9, out: 0 };
    run(m, 3, { speed, seen: () => {
      const now = Array.from({ length: LEGS }, (_, i) => toe(m, i).add(m.obj.position));
      T.low = Math.min(T.low, ...now.map((v) => v.y));
      const down = now.map((v) => v.y < 0.02);
      T.stood = Math.min(T.stood, down.filter(Boolean).length);
      if (was) now.forEach((v, i) => { if (down[i] && was[i].y < 0.02) T.slid = Math.max(T.slid, v.distanceTo(was[i])); if (!down[i]) T.went.add(i); });
      was = now;
      T.hers = Math.min(T.hers, at(m, m.model.parts.hip, 0, -28, 0).y);
      for (let i = 0; i < LEGS; i++) T.out = Math.max(T.out, now[i].distanceTo(hip(m, i).add(m.obj.position)));
    } });
    const how = `${state} at ${hp}`;
    assert.ok(T.slid < 0.035, `${how}: ${T.slid} m in a frame`);
    assert.ok(T.stood >= 3 && T.went.size === LEGS, `${how}: ${T.stood} of them stand, and ${T.went.size} of them go`);
    assert.ok(T.low > -0.05 && T.hers > 0.25, `${how}: ${T.low}, and hers ${T.hers}`);
    assert.ok(T.out < (RIDER.femur + RIDER.tibia + RIDER.claw) * U * BIG, `${how}: ${T.out} m`);
  }
});

test('turning where she stands it goes round after her, foot by foot', () => {
  const m = abbess('chase');
  run(m, 0.8);
  const T = { off: 9, up: 0 };
  let i = 0;
  run(m, 4, { seen: () => {
    m.yaw = Math.min(Math.PI, (i++ / 60) * 1.2);
    if (i % 5) return;
    for (let n = 0; n < LEGS; n++) { const v = toe(m, n).applyAxisAngle(V(0, 1, 0), -m.obj.rotation.y); T.off = Math.min(T.off, v.x * (n % 2 ? -1 : 1)); }
    T.up = Math.max(T.up, Array.from({ length: LEGS }, (_, n) => toe(m, n).y).filter((y) => y > 0.05).length);
  } });
  assert.ok(T.off > 0.2, `none is left on the other side of her: ${T.off}`);
  assert.ok(T.up > 0 && T.up <= 3, `${T.up} at once`);
});

test('for the Silk Lance both hands are on the distaff, and the thread is as long as the mark and she goes after it', () => {
  const T = { hands: 9, far: 0, wide: 0, point: null, off: 9, back: 9 };
  const { l, w, lunge } = SK.silklance;
  attack('silklance', (m, s) => {
    const { hand, handL } = m.model.parts;
    if (s > -0.3 && s < 0.05) T.hands = Math.min(T.hands, at(m, handL, 0, -1.6, 0).distanceTo(at(m, hand, 0, 10, 0)));
    if (s < -0.1) T.back = Math.min(T.back, at(m, hand, 0, DISTAFF.top, 0).z);
    if (s > 0.06 && s < 0.2) {
      if (!T.point) T.point = way(hand, 0, 1, 0);
      for (let i = 6; i < 12; i++) { const t = strung(m, i); if (!t.long) continue; const e = t.b.add(m.obj.position); T.far = Math.max(T.far, e.z); T.wide = Math.max(T.wide, Math.abs(e.x)); }
    }
    if (s > 0.1 && s < 0.3) T.off = Math.min(T.off, ...Array.from({ length: LEGS }, (_, i) => toe(m, i).y));
  }, { goes: lunge });
  assert.ok(T.hands < 0.4, `both hands: ${T.hands}`);
  assert.ok(T.back < 1, `it is drawn back: ${T.back}`);
  assert.ok(T.point.z > 0.9, `and points: ${T.point.toArray()}`);
  assert.ok(T.far > l - 1 && T.far < l + 0.5, `${T.far} m, for ${l}`);
  assert.ok(T.wide > w * 0.25 && T.wide < w / 2 + 0.2, `${T.wide} m to the side, for ${w / 2}`);
  assert.ok(T.off > 0.3, `and it is off the floor with her: ${T.off}`);
});

test('at the Webfall there is a web over every mark, and it comes down there as the blow lands, as wide as the mark', () => {
  const { n, out, r, wind } = SK.webfall;
  const T = { high: 0, wool: 0, laid: 0, size: 0, on: 0 };
  assert.ok(webHigh(-wind * 0.6, wind) > 90 && webHigh(-0.02, wind) < 16 && webHigh(0.1, wind) === 0);
  attack('webfall', (m, s) => {
    const [web] = m.model.webs;
    if (s < -0.3) T.wool = Math.max(T.wool, wool(m).y);
    if (!web.visible) return;
    for (let i = 0; i < n; i++) {
      const v = of(m, web, i);
      const a = (i * 2 * Math.PI) / n;
      assert.ok(flat(v, Math.sin(a) * out, Math.cos(a) * out) < 0.1, `web ${i} over its mark: ${v.toArray()}`);
      if (s < -0.4) T.high = Math.max(T.high, v.y);
      if (s > 0.02 && s < 0.3) { T.laid = Math.max(T.laid, Math.abs(v.y)); T.size = Math.max(T.size, of(m, web, i, 28, 0, 0).distanceTo(v)); T.on++; }
    }
  });
  assert.ok(T.wool > 6.6, `she reaches up for them: ${T.wool}`);
  assert.ok(T.high > 8 && T.laid < 0.16 && T.on > n * 10, `from ${T.high} m to ${T.laid}`);
  assert.ok(Math.abs(T.size - r) < 0.3, `${T.size} m, for ${r}`);
});

test('for the Binding Ring it is over her and turns her, and what is bound is the ring round her and no more', () => {
  const { r0, r } = SK.bindingring;
  const T = { over: 0, turned: 0, was: null, near: 9, far: 0, first: null, all: 0, high: 0 };
  const m = attack('bindingring', (o, s) => {
    const { rider, head, hip: h } = o.model.parts;
    if (s > -0.4 && s < 0.2) T.over = Math.max(T.over, at(o, rider).y - at(o, head).y);
    const f = way(h, 0, 0, 1);
    const w = Math.atan2(f.x, f.z);
    if (s < 0 && T.was != null) T.turned += Math.atan2(Math.sin(w - T.was), Math.cos(w - T.was));
    T.was = w;
    const [bond] = o.model.bonds;
    if (!bond.visible) return;
    const count = Array.from({ length: 12 }, (_, i) => there(bond, i)).filter(Boolean).length;
    if (T.first == null && count) T.first = count;
    T.all = Math.max(T.all, count);
    if (s > 0.02 && s < 0.5) { T.near = Math.min(T.near, ...[0, 5].map((i) => flat(of(o, bond, i, 0, 0, RING[0])))); T.far = Math.max(T.far, ...[0, 5].map((i) => flat(of(o, bond, i, 0, 0, RING[1])))); }
  });
  assert.ok(T.over > 0.8, `over her head: ${T.over}`);
  assert.ok(Math.abs(Math.abs(T.turned) - Math.PI * 6) < 0.4, `round three times: ${T.turned}`);
  assert.ok(T.first < 4 && T.all === 12, `laid from ${T.first} to ${T.all}`);
  assert.ok(Math.abs(T.near - r0) < 0.3 && Math.abs(T.far - r) < 0.2, `${T.near} to ${T.far} m, for ${r0} to ${r}`);
  assert.ok(m.model.bonds.every((o) => !o.visible), 'and it is gone again');
});

test('her needles hang before her with a thread to each, and go to the ends of the five marks', () => {
  const { arms, spread, l } = SK.needlefan;
  const T = { hung: 0, tied: 0, ends: new Set(), far: 0, off: 0 };
  assert.ok(flown(-0.1, 0) === 0 && flown(0.3, 2) === 1);
  attack('needlefan', (m, s) => {
    const [list] = m.model.needles;
    if (!list.visible) return;
    if (s > -0.2 && s < -0.05) for (let i = 0; i < NEEDLES; i++) { const v = of(m, list, i); if (v.y > 3 && v.z > 0.4) T.hung = Math.max(T.hung, i + 1); if (strung(m, 18 + i).b.distanceTo(v) < 0.1) T.tied = Math.max(T.tied, i + 1); }
    if (s < 0.3 || s > 0.36) return;
    for (let i = 0; i < NEEDLES; i++) {
      const v = of(m, list, i);
      const a = Math.atan2(v.x, v.z);
      const arm = Math.round(a / spread + (arms - 1) / 2);
      T.ends.add(arm);
      T.off = Math.max(T.off, Math.abs(a - (arm - (arms - 1) / 2) * spread));
      T.far = Math.max(T.far, Math.abs(flat(v) - l));
    }
  });
  assert.ok(T.hung === NEEDLES && T.tied === NEEDLES, `${T.hung} hang, ${T.tied} are tied`);
  assert.deepEqual([...T.ends].sort(), Array.from({ length: arms }, (_, i) => i));
  assert.ok(T.off < 0.03 && T.far < 0.6, `${T.off} off the line, ${T.far} m off its end`);
});

test('at the Loom Step they go over on a thread, both of them, with every foot off the floor, and come down on all six', () => {
  const T = { up: 0, off: 0, thread: 0, down: 9 };
  attack('loomstep', (m, s) => {
    const feet = Array.from({ length: LEGS }, (_, i) => toe(m, i).y);
    if (s > 0.1 && s < 0.3) { T.off = Math.max(T.off, Math.min(...feet)); T.up = Math.max(T.up, at(m, m.model.parts.head).y); T.thread = Math.max(T.thread, strung(m, 33).b.y); }
    if (s > 0.62 && s < 0.7) T.down = Math.min(T.down, Math.max(...feet));
  }, { goes: SK.loomstep.lunge });
  assert.ok(T.off > 1.6 && T.up > 6.5, `every foot ${T.off} m up, her head ${T.up}`);
  assert.ok(T.thread > 12, `on a thread from ${T.thread} m`);
  assert.ok(T.down < 0.05, `and down: ${T.down}`);
});

test('left alone she draws the thread to the floor, tries her keys, is told what to say and says it, and is let go of', () => {
  const p = (m) => m.model.parts;
  const T = { spindle: 9, slack: 0, jerk: 0, said: 0, shut: 9 };
  for (const [n, check, least] of [
    [0, (m, u) => { T.spindle = Math.min(T.spindle, at(m, p(m).spindle, 0, SPINDLE.low, 0).y); return u > SPINS[1] && u < SPINS[2] && at(m, p(m).spindle).x < -1.2; }, 60],
    [1, (m, u) => u > KEYS[1] && u < KEYS[2] && at(m, p(m).handL).distanceTo(at(m, p(m).hip, -5, -5, 6)) < 1, 100],
    [2, (m, u) => { if (u > TOLD[2] + 0.1 && u < TOLD[3]) T.said = Math.max(T.said, p(m).jaw.rotation.x); if (u > TOLD[1] && u < TOLD[2]) { T.shut = Math.min(T.shut, p(m).jaw.rotation.x); return at(m, p(m).rider).x > 0.4 && toe(m, 0).distanceTo(at(m, p(m).head, 4.6, 5, 4.4)) < 0.7; } return false; }, 60],
    [3, (m, u) => { if (u > LET[1] && u < LET[2]) { T.slack = Math.max(T.slack, way(p(m).head, 0, 0, 1).y * -1); return m.model.fire.color.g < 0.55; } if (u > LET[2]) T.jerk = Math.max(T.jerk, at(m, p(m).hip).y); return false; }, 100],
  ]) {
    const m = abbess('idle');
    let seen = 0;
    run(m, until(m, n), { seen: () => { if (check(m, m.abbess.into)) seen++; } });
    assert.ok(seen > least, `${n}: ${seen} frames of it`);
  }
  assert.ok(T.spindle > -0.02 && T.spindle < 0.35, `the spindle is let down to ${T.spindle} m`);
  assert.ok(T.said > 0.2 && T.said > T.shut + 0.15, `she listens ${T.shut}, and says it ${T.said}`);
  const still = abbess('idle');
  run(still, 1);
  assert.ok(T.slack > 0.6 && T.jerk > at(still, p(still).hip).y + 0.15, `her head hangs ${T.slack}, and she is had again, ${T.jerk} m`);
});

test('under half health it has climbed up behind her crown, and it is not she who moves her head', () => {
  const [well, ill] = [abbess('chase'), abbess('chase', { hp: 0.4 })];
  for (const m of [well, ill]) run(m, 2.5);
  const over = (m) => at(m, m.model.parts.rider).y - at(m, m.model.parts.head).y;
  assert.ok(over(well) < -0.2 && over(ill) > 0.6, `${over(well)}, and then ${over(ill)}`);
  const moves = (m) => { let [n, was] = [0, null]; run(m, 2, { seen: () => { const v = m.model.parts.head.rotation.z; if (was != null) n += Math.abs(v - was); was = v; } }); return n; };
  const [a, b] = [moves(well), moves(ill)];
  assert.ok(b > a * 2 && b > 0.6, `${a}, and then ${b}`);
});

test('struck she swings away from it, all of her, and it does not lose its feet', () => {
  const m = abbess('chase');
  run(m, 1.5);
  const was = at(m, m.model.parts.hip, 0, -28, 0);
  const feet = Array.from({ length: LEGS }, (_, i) => toe(m, i));
  m.flashDir = { x: 0, z: -1 };
  m.hitT = 0.34;
  const T = { swung: 0, slid: 0 };
  run(m, 0.6, { seen: () => { T.swung = Math.max(T.swung, was.z - at(m, m.model.parts.hip, 0, -28, 0).z); feet.forEach((v, i) => { const w = toe(m, i); if (w.y < 0.02) T.slid = Math.max(T.slid, flat(w, v.x, v.z)); }); } });
  assert.ok(T.swung > 0.35, `${T.swung} m`);
  assert.ok(T.slid < 0.1, `${T.slid} m`);
});

test('whatever she does nothing of her goes through the floor, and the distaff keeps out of her face', () => {
  for (const hp of [1, 0.4]) {
    for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 3.4]]) {
      const m = abbess(state, { hp });
      let [low, near, i] = [9, 9, 0];
      run(m, 3, { speed, seen: () => {
        if (i++ % 4 || m.t < 0.4) return;
        low = Math.min(low, lowest(m));
        for (let y = DISTAFF.foot; y < DISTAFF.top; y += 4) near = Math.min(near, at(m, m.model.parts.hand, 0, y, 0).distanceTo(at(m, m.model.parts.head, 0, 4, 0)));
      } });
      assert.ok(low > -0.12, `${state} at ${hp}: ${low}`);
      assert.ok(near > 0.9, `${state} at ${hp}: ${near} m from her face`);
    }
    for (const name of Object.keys(SK)) {
      let [low, i] = [9, 0];
      attack(name, (m) => { if (!(i++ % 5)) low = Math.min(low, lowest(m)); }, { hp, goes: SK[name].lunge || 0 });
      assert.ok(low > -0.15, `${name} at ${hp}: ${low}`);
    }
  }
});

test('in the end it sets her on her feet, winds her up to the chin, and goes up its thread', () => {
  for (const hp of [1, 0.3]) for (const side of [1, -1]) {
    const m = abbess('chase', { hp });
    run(m, 1.2);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: side, hvy: 0, loot: [], keepBody: true });
    const { parts: p, fire, rings } = m.model;
    const lit = fire.color.r;
    const T = { low: 9, jump: 0 };
    let [u, was] = [0, null];
    run(m, DONE.gone + 0.2, { seen: () => {
      u += DT;
      if (u > DONE.gone) return;
      if (Math.round(u / DT) % 5 === 0) T.low = Math.min(T.low, lowest(m));
      const now = [at(m, p.hip), at(m, p.head), at(m, p.hand), at(m, p.spindle), ...Array.from({ length: LEGS }, (_, i) => toe(m, i))];
      if (was && u < DONE.leaves) T.jump = Math.max(T.jump, ...now.map((v, i) => v.distanceTo(was[i])));
      was = now;
      const nears = (t) => Math.abs(u - t) < DT / 2;
      if (nears(DONE.stands + 0.05)) T.stood = Math.abs(at(m, p.hip, 0, -30, 0).y);
      if (nears(DONE.wound)) { T.wound = Array.from({ length: RINGS }, (_, i) => there(rings[0], i)).filter(Boolean).length; T.chin = of(m, rings[0], RINGS - 1).y; T.head = at(m, p.head).y; T.over = at(m, p.rider).y - at(m, p.head).y; }
      if (nears(DONE.gone - 0.3)) { T.lies = box(p.hip).max.y; T.long = Math.abs(at(m, p.head).z); T.light = fire.color.r; T.rider = box(p.rider).getSize(V()).length(); T.staff = way(p.hand, 0, 1, 0).y; }
    } });
    const how = `at ${hp}, ${side}`;
    assert.ok(T.stood < 0.12, `${how}: she stands on her own feet: ${T.stood}`);
    assert.ok(T.wound === RINGS && T.chin < T.head && T.chin > T.head - 1, `${how}: ${T.wound} times round, to ${T.chin} m, and her chin is at ${T.head}`);
    assert.ok(T.over > 1.4, `${how}: from over her: ${T.over}`);
    assert.ok(T.lies < 3 && T.long > 3.4, `${how}: she lies ${T.lies} m high and ${T.long} long`);
    assert.ok(Math.abs(T.staff) < 0.2, `${how}: the distaff is on the floor`);
    assert.ok(T.light < lit * 0.2 && T.rider < 0.1, `${how}: the light is out ${T.light}, and it is gone ${T.rider}`);
    assert.ok(T.low > -0.12, `${how}: nothing through the floor: ${T.low}`);
    assert.ok(T.jump < 0.5, `${how}: and nothing jumps: ${T.jump}`);
  }
});
