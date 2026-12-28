import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { BRANNOCH_KIND, crawled, DONE, LEGS, LINKS, TOSS } from '../src/entities/brannoch.js';
import { BRANNOCH_U as U, LIMB, STRAND, SWORD } from '../src/entities/brannochForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const BRANNOCH = 'brannoch';
const { skills: SK, scale: BIG } = GREAT_BOSSES[BRANNOCH];
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Ser Brannoch as World 1 drives him, with nothing round him but flat ground and a hunter. */
function brannoch(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, BRANNOCH, 0, 0);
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
function attack(name, seen, { goes = 0, ...how } = {}) {
  const m = brannoch('chase', how);
  run(m, 0.7);
  let s = -SK[name].wind;
  for (const [state, secs] of [[`${name}wind`, SK[name].wind], [name, SK[name].strike], ['recover', 0.55], ['chase', 1.4]]) {
    m.stateN++;
    m.applyServerAnimState(state);
    run(m, secs, { speed: state === name ? goes / secs : 0, seen: () => seen(m, (s += DT)) });
  }
  return m;
}
/** Runs him on to the first stretch in which the habit `n` is what he does, by the dice every screen throws. */
function until(m, n) {
  const { every } = BRANNOCH_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (BRANNOCH_KIND.habits.length + 1)) !== n) from += every;
  run(m, from - m.t);
  return every;
}
const meshes = (root) => { const out = []; root.traverse((o) => o.isMesh && out.push(o)); return out; };
const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
const box = (o) => new THREE.Box3().setFromObject(o, true);
/** The lowest there is of him to be seen: of the many that are drawn at once, by their own corners. */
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
/** The point (x, y, z) of `o`, in its own units, from where he stands: metres of the world. */
const at = (m, o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z).multiplyScalar(U)).sub(m.obj.position);
const way = (o, x, y, z) => V(x, y, z).transformDirection(o.matrixWorld);
const W = new THREE.Matrix4();
const point = (m) => at(m, m.model.parts.hand, 0, SWORD.tip, 0);
/** The point (x, y, z) of the `i`th of many. */
const of = (m, o, i, x = 0, y = 0, z = 0) => { o.getMatrixAt(i, W); return o.localToWorld(V(x, y, z).multiplyScalar(U).applyMatrix4(W)).sub(m.obj.position); };
/** The end of its `i`th leg; the last six of them are those that run. */
const toe = (m, i) => of(m, m.model.limbs.at(-1), i, 0, LIMB.low, 0);
const RUNS = [6, 7, 8, 9, 10, 11];
const head = (m) => at(m, m.model.parts.maw, 0, 1, 3);

test('Ser Brannoch is a green knight with his breast open, one clean arm, and something in him with a great many legs', () => {
  const [a, b] = [MONSTER_BUILDERS[BRANNOCH](), MONSTER_BUILDERS[BRANNOCH]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(BRANNOCH), 'his wrists and ankles are his own');
  for (const k of ['visor', 'plume', 'leafL', 'leafR', 'cloak', 'capA', 'capB', 'capC', 'capD', 'tail', 'tailEnd', 'maw', 'feelerL', 'feelerR', 'larva', 'skirts', 'sword']) assert.ok(meshes(a.parts[k]).length, k);
  assert.deepEqual([a.links[0].count, a.limbs[0].count], [LINKS, LEGS]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(a.fire !== b.fire, 'each has his own light');
  const m = brannoch('idle');
  run(m, 0.6);
  const p = m.model.parts;
  assert.ok(!p.larva.visible && m.model.strands.every((o) => !o.visible), 'and he has nothing out');
  // It has its head in his helm, and as much of it as there is is in his breast; none of its legs are on the floor.
  assert.ok(head(m).distanceTo(at(m, p.head, 0, 5.6, 4)) < 0.5, `in the helm: ${head(m).toArray()}`);
  for (let i = 3; i < LINKS - 1; i++) { const v = p.body.worldToLocal(of(m, m.model.links[0], i).add(m.obj.position)).divideScalar(U); assert.ok(Math.hypot(v.x, v.z) < 7 && v.y > -4 && v.y < 15, `link ${i}: ${v.toArray()}`); }
  for (let i = 0; i < LEGS; i++) assert.ok(toe(m, i).y > 1.6, `leg ${i}: ${toe(m, i).y}`);
  assert.ok(way(p.hand, 0, 1, 0).y > 0.7, 'and the sword is up');
});

test('the Brood Cleave comes from behind his head down to the floor in its ring, and two of its legs have hold of it with him', () => {
  const T = { high: 0, behind: 9, lands: null, hold: 9, low: 9 };
  attack('broodcleave', (m, s) => {
    const v = point(m);
    if (s < -0.1) { T.high = Math.max(T.high, v.y); T.behind = Math.min(T.behind, v.z); }
    if (s < -0.14 && s > -0.3) T.hold = Math.min(T.hold, toe(m, 6).distanceTo(at(m, m.model.parts.hand, 0, -5, 0)));
    if (s > 0.02 && !T.lands) T.lands = v;
    T.low = Math.min(T.low, v.y);
  });
  assert.ok(T.high > 8 && T.behind < -3, `up ${T.high} and behind ${T.behind}`);
  assert.ok(T.hold < 0.5, `on the hilt: ${T.hold} m`);
  assert.ok(T.lands.y < 0.7 && Math.hypot(T.lands.x, T.lands.z - SK.broodcleave.off) < SK.broodcleave.r, `${T.lands.toArray()} for ${SK.broodcleave.off}, ${SK.broodcleave.r}`);
  assert.ok(T.low > -0.15, `not through the floor: ${T.low}`);
});

test('for the Hollow Charge its own legs come out and stand, his boots are off the floor, and the sword is level before him', () => {
  const T = { stand: 0, up: 9, sword: [], back: [], cloak: -9 };
  const { hollowcharge: H } = SK;
  attack('hollowcharge', (m, s) => {
    if (s > 0) T.cloak = Math.max(T.cloak, at(m, m.model.parts.cloak).y - box(m.model.parts.cloak).min.y);
    if (s > 0) T.over = Math.max(T.over ?? -9, box(m.model.parts.cloak).max.y - at(m, m.model.parts.cloak).y);
    if (s > -0.08 && s < H.strike * 0.8) {
      T.stand = Math.max(T.stand, RUNS.filter((i) => toe(m, i).y < 0.12).length);
      T.up = Math.min(T.up, at(m, m.model.parts.footL).y, at(m, m.model.parts.footR).y);
    }
    if (s > 0.02 && s < 0.4) T.sword.push([way(m.model.parts.hand, 0, 1, 0), point(m)]);
    if (s > H.strike + 1.6) T.back.push(...RUNS.map((i) => toe(m, i).y));
  }, { goes: H.lunge });
  assert.equal(T.stand, 6, 'all six of them');
  assert.ok(T.up > 0.42, `his ankles: ${T.up} m`);
  for (const [d, v] of T.sword) assert.ok(d.z > 0.94 && Math.abs(d.y) < 0.3 && v.z > 6, `${d.toArray()} ${v.toArray()}`);
  assert.ok(T.over < 0.9 && T.cloak > 1.5, `his cloak is behind him and not over him: ${T.over}, ${T.cloak}`);
  assert.ok(Math.min(...T.back) > 1.6, `and they are put away again: ${Math.min(...T.back)}`);
});

test('at the Sporeburst his breast is thrown open, his helm goes back and the caps swell and are spent', () => {
  const T = { wide: 0, shut: 9, most: 0, least: 9, helm: 1, rises: 0 };
  attack('sporeburst', (m, s) => {
    const { leafR, capA, head: h, body } = m.model.parts;
    if (s < 0) { T.shut = Math.min(T.shut, leafR.rotation.y); T.most = Math.max(T.most, capA.scale.x); }
    if (s > 0.1 && s < 0.6) { T.wide = Math.max(T.wide, leafR.rotation.y); T.least = Math.min(T.least, capA.scale.x); T.helm = Math.min(T.helm, way(h, 0, 1, 0).y); T.rises = Math.max(T.rises, body.worldToLocal(head(m).add(m.obj.position)).y / U); }
  });
  assert.ok(T.wide > 0.9 && T.shut < 0.05, `open ${T.wide}, from ${T.shut}`);
  assert.ok(T.most > 1.3 && T.least < 0.8, `the caps: ${T.most}, ${T.least}`);
  assert.ok(T.helm < 0.2 && T.rises > 22, `the helm ${T.helm}, its head ${T.rises}`);
});

test('the Tendrils go out along the three lines he draws, as far as they are long, and are drawn in again', () => {
  const T = { far: 0, off: 0, ways: new Set(), early: 0 };
  const { arms, spread, l, w } = SK.tendrils;
  const m = attack('tendrils', (o, s) => {
    const [many] = o.model.strands;
    if (!many.visible) return;
    for (let i = 0; i < many.count; i++) {
      many.getMatrixAt(i, W);
      if (Math.abs(W.determinant()) < 1e-6) continue;
      const v = of(o, many, i, 0, 0, STRAND);
      const r = Math.hypot(v.x, v.z);
      if (s < -0.2) T.early = Math.max(T.early, r);
      if (s < 0.06 || s > 0.3 || r < 3.4) continue;
      const a = Math.atan2(v.x, v.z) / spread + (arms - 1) / 2;
      const n = Math.max(0, Math.min(arms - 1, Math.round(a)));
      T.ways.add(n);
      T.far = Math.max(T.far, r);
      T.off = Math.max(T.off, r * Math.abs(Math.sin((a - n) * spread)));
    }
  });
  assert.equal(T.ways.size, arms, 'every way');
  assert.ok(T.far > l - 1 && T.far < l + 0.6, `${T.far} m, for ${l}`);
  assert.ok(T.off < w / 2, `and nowhere but in the lines: ${T.off} m to the side, for ${w / 2}`);
  assert.ok(T.early < 4.6, `and not before their time: ${T.early}`);
  assert.ok(m.model.strands.every((o) => !o.visible), 'and they are in');
});

test('he takes the larva out of his own breast, and it comes down where the ring is', () => {
  const T = { out: null, hand: 0, over: 0, last: null };
  attack('larvaltoss', (m, s) => {
    const { larva, body, handL } = m.model.parts;
    const k = 1 + s / SK.larvaltoss.wind;
    if (!larva.visible) return;
    if (!T.out) T.out = body.worldToLocal(at(m, larva).add(m.obj.position)).divideScalar(U);
    if (k > TOSS.takes && k < TOSS.thrown) T.hand = Math.max(T.hand, at(m, larva).distanceTo(at(m, handL, 0, -3.6, 0)));
    if (k > TOSS.up - 0.04 && k < TOSS.up + 0.08) T.over = Math.max(T.over, at(m, larva).y - at(m, m.model.parts.armL).y);
    if (s < 0) T.last = at(m, larva);
  });
  assert.ok(Math.abs(T.out.x) < 6 && T.out.y > 2 && T.out.y < 13 && T.out.z < 14, `out of his breast: ${T.out.toArray()}`);
  assert.ok(T.hand < 0.6 && T.over > 0.8, `in his hand ${T.hand}, and up ${T.over}`);
  assert.ok(Math.hypot(T.last.x, T.last.z - SK.larvaltoss.off) < 0.7 && T.last.y < 1.2, `${T.last.toArray()} for ${SK.larvaltoss.off}`);
});

test('hard pressed it puts his helm back and carries him, and no foot of it slides on the floor', () => {
  const [well, ill] = [brannoch('chase'), brannoch('chase', { hp: 0.4 })];
  for (const m of [well, ill]) run(m, 1.5);
  assert.ok(way(well.model.parts.head, 0, 1, 0).y > 0.8 && way(ill.model.parts.head, 0, 1, 0).y < 0.5, 'the helm is off its head');
  assert.ok(head(ill).y > head(well).y + 0.1 && RUNS.every((i) => toe(ill, i).y < 0.1 && toe(well, i).y > 1.6));
  for (const speed of [1.2, 3.3]) {
    const m = brannoch('chase', { hp: 0.4 });
    run(m, 1.5, { speed });
    const was = RUNS.map(() => null);
    const T = { slide: 0, steps: 0, boots: 9, down: 9 };
    run(m, 3, { speed, seen: () => {
      let down = 0;
      RUNS.forEach((i, n) => {
        const v = toe(m, i).add(m.obj.position);
        const on = v.y < 0.045;
        if (on) down++;
        if (on && was[n]?.on) T.slide = Math.max(T.slide, Math.hypot(v.x - was[n].v.x, v.z - was[n].v.z) / DT);
        if (on && was[n] && !was[n].on) T.steps++;
        was[n] = { v, on };
      });
      T.down = Math.min(T.down, down);
      T.boots = Math.min(T.boots, box(m.model.parts.footL).min.y, box(m.model.parts.footR).min.y);
    } });
    assert.ok(T.slide < 0.35 + 0.12 * speed, `${speed}: ${T.slide} m a second`);
    assert.ok(T.steps >= 6 && T.down >= 2, `${speed}: ${T.steps} steps, never fewer than ${T.down} down`);
    assert.ok(T.boots > 0, `${speed}: his boots clear the floor by ${T.boots}`);
  }
});

test('left alone his arm goes through its drill, it looks out at his visor, sets his left arm for him, and is still when he has the veil', () => {
  const p = (m) => m.model.parts;
  const still = { at: null, moved: 0 };
  for (const [n, check, least] of [
    [0, (m) => { const d = way(p(m).hand, 0, 1, 0); return d.y > 0.97 && point(m).z > 1; }, 30],
    [0, (m) => { const d = way(p(m).hand, 0, 1, 0); return d.z > 0.95 && at(m, p(m).hand).z > 2; }, 20],
    [1, (m) => p(m).visor.rotation.x < -1 && head(m).distanceTo(at(m, p(m).head, 0, 5.6, 4)) > 0.3, 60],
    [2, (m) => toe(m, 2).distanceTo(at(m, p(m).handL)) < 0.6 && at(m, p(m).handL).z > 0.8, 60],
    [3, (m) => at(m, p(m).armR, 0, -7, 0).distanceTo(at(m, p(m).head, 0, 4.4, 6.5)) < 0.75, 100],
  ]) {
    const m = brannoch('idle');
    let seen = 0;
    run(m, until(m, n), { seen: () => {
      if (check(m)) seen++;
      if (n === 3 && m.brannoch.hush > 0.97) { const q = p(m).feelerL.rotation.x; if (still.at != null) still.moved = Math.max(still.moved, Math.abs(q - still.at) / DT); still.at = q; }
    } });
    assert.ok(seen > least, `${n}: ${seen} frames of it`);
  }
  assert.ok(still.at != null && still.moved < 0.05, `nothing in there moves: ${still.moved}`);
});

test('standing, walking and at a run nothing of him goes through the floor, and his sword keeps out of him', () => {
  for (const hp of [1, 0.4]) for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 3.3]]) {
    const m = brannoch(state, { hp });
    let low = 9;
    let near = 9;
    let i = 0;
    run(m, 3, { speed, seen: () => {
      if (i++ % 3 || m.t < 0.4) return;
      low = Math.min(low, lowest(m));
      for (let y = SWORD.root; y < SWORD.tip; y += 4) near = Math.min(near, at(m, m.model.parts.hand, 0, y, 0).distanceTo(at(m, m.model.parts.head, 0, 6, 0)));
    } });
    assert.ok(low > -0.12, `${state} at ${hp}: ${low}`);
    assert.ok(near > 0.7, `${state} at ${hp}: ${near} m from his helm`);
  }
});

test('in the end it crawls out of him and dies on its back, and he sits down with his sword on his knees', () => {
  for (const hp of [1, 0.3]) {
    const m = brannoch('chase', { hp });
    run(m, 1.2);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
    const { parts: p, links, fire } = m.model;
    const T = { low: 9, jump: 0, far: 0 };
    let u = 0;
    let was = null;
    const lit = fire.color.r;
    run(m, DONE.gone + 0.3, { seen: () => {
      u += DT;
      if (u > DONE.gone) return;
      if (Math.round(u / DT) % 4 === 0) T.low = Math.min(T.low, lowest(m));
      const now = [at(m, p.hip), head(m), ...Array.from({ length: LEGS }, (_, i) => toe(m, i))];
      if (was) T.jump = Math.max(T.jump, ...now.map((v, i) => v.distanceTo(was[i])));
      was = now;
      if (Math.abs(u - DONE.dims - 0.3) > DT / 2) return;
      T.hip = at(m, p.hip).y;
      T.blade = way(p.hand, 0, 1, 0);
      T.over = at(m, p.hand, 0, 22, 0).y - Math.max(at(m, p.kneeL).y, at(m, p.kneeR).y);
      T.veil = at(m, p.handL, 0, -3.6, 0).distanceTo(at(m, p.armR, -3, -6.4, 2));
      T.head = head(m);
      T.back = of(m, links[0], 2, 0, 1, 0).y - of(m, links[0], 2).y;
      T.visor = p.visor.rotation.x;
      T.light = fire.color.r;
    } });
    assert.ok(T.hip < 1.4 && Math.abs(T.blade.x) > 0.9 && Math.abs(T.blade.y) < 0.15 && T.over > -0.2 && T.over < 1.4, `he sits: ${JSON.stringify(T)}`);
    assert.ok(T.veil < 1, `with his hand on it: ${T.veil}`);
    assert.ok(T.head.z > 5 && T.head.y < 0.8 && T.back < 0, `it is out, and over: ${JSON.stringify(T)}`);
    assert.ok(Math.abs(T.visor) < 0.02 && T.light < 0.2 * lit, `his visor is down, and there is no light: ${T.visor}, ${T.light}`);
    assert.ok(T.low > -0.13, `at ${hp}: nothing in the floor: ${T.low}`);
    assert.ok(T.jump < 0.75, `at ${hp}: and it goes without a jump: ${T.jump} m in a frame`);
    assert.ok(crawled(0) < crawled(1) && crawled(DONE.stops) > 60);
  }
});
