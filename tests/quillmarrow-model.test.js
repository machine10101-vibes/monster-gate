import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { GREAT_BOSSES } from '../src/data/greatBosses.js';
import { glance } from '../src/entities/beastMoves.js';
import { BEES, BREATH, CELLS, DIP, DONE, HATS, LINKS, PUFFS, QUILL_KIND, TELLS } from '../src/entities/quillmarrow.js';
import { CELL, DIPPER, HAT_AT, QUILL_U as U, SKEP } from '../src/entities/quillForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { Monster, MONSTER_BUILDERS } from '../src/entities/monsters.js';

const QUILL = 'quillmarrow';
const { skills: SK, scale: BIG } = GREAT_BOSSES[QUILL];
const DT = 1 / 60;
// He keeps World 1's time: here it runs with the frames.
const realNow = Date.now;
let clock = 1e9;
Date.now = () => clock;
after(() => { Date.now = realNow; });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const quiet = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
/** Quill Marrow as World 1 drives him, with nothing round him but flat ground and a hunter. */
function quill(state = 'chase', { hp = 1, id = 'm1' } = {}) {
  const m = new Monster({
    scene: new THREE.Scene(), monsters: [], fx: quiet(), vfx: quiet(), audio: quiet(), hud: quiet(), time: 0,
    shake() {}, punch() {}, slowmo() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
    world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
    player: { pos: { x: 0, y: 0, z: 9 }, dead: false },
  }, QUILL, 0, 0);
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
  const m = quill('chase', how);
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
  const { every } = QUILL_KIND.beat;
  let from = every;
  while (Math.floor(glance(m, from + 0.1, every).what * 0.999 * (QUILL_KIND.habits.length + 1)) !== n) from += every;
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
/** The point (x, y, z) of the `i`th of many; and whether it is there at all. */
const of = (m, o, i, x = 0, y = 0, z = 0) => { o.getMatrixAt(i, W); return o.localToWorld(V(x, y, z).multiplyScalar(U).applyMatrix4(W)).sub(m.obj.position); };
const there = (o, i) => { o.getMatrixAt(i, W); return Math.abs(W.determinant()) > 1e-6; };
const honey = (m) => at(m, m.model.parts.hand, 0, (DIPPER.neck + DIPPER.top) / 2, 0);
const bees = (m) => Array.from({ length: BEES }, (_, i) => of(m, m.model.bees[0], i));
const flat = (v, x = 0, z = 0) => Math.hypot(v.x - x, v.z - z);
/** How many of them are well off him, and off his skep and his dipper. */
const abroad = (m) => { const k = at(m, m.model.parts.skep, 0, SKEP.top / 2, 0); return bees(m).filter((v) => flat(v) > 1.3 && v.distanceTo(k) > 1.5 && v.distanceTo(honey(m)) > 0.9).length; };

test('Quill Marrow is a bent man in a straw hat, with a skep of live bees on his back and a smoker on a chain', () => {
  const [a, b] = [MONSTER_BUILDERS[QUILL](), MONSTER_BUILDERS[QUILL]()];
  const [one, two] = [meshes(a.root), meshes(b.root)];
  assert.ok(one.length < 60, `${one.length} meshes`);
  assert.ok(!JOINT_TYPES.includes(QUILL), 'his wrists and ankles are his own');
  for (const k of ['hat', 'veil', 'skep', 'smoker', 'glob', 'skirts', 'sword']) assert.ok(meshes(a.parts[k]).length, k);
  assert.deepEqual([a.bees[0].count, a.links[0].count, a.cells[0].count], [BEES, LINKS, CELLS]);
  assert.ok(one.filter((m, i) => m.geometry !== two[i].geometry).length <= 4, 'the carving is shared');
  assert.ok(a.fire !== b.fire && a.beeFire !== a.fire, 'each has his own light, and his bees theirs');
  const m = quill('idle');
  run(m, 0.8);
  const p = m.model.parts;
  assert.ok(!p.glob.visible && m.model.cells.every((o) => !o.visible), 'and he has nothing out');
  assert.ok(at(m, p.hat).distanceTo(at(m, p.head, ...HAT_AT)) < 0.1, 'his hat is on');
  assert.ok(at(m, p.skep, 0, SKEP.top / 2, 0).z < -0.8 && at(m, p.head).z > 0.3, 'the skep is behind him, and he is bent under it');
  assert.ok(way(p.hand, 0, 1, 0).y > 0.97 && Math.abs(at(m, p.hand, 0, DIPPER.low, 0).y) < 0.06, `he leans on the dipper: ${at(m, p.hand, 0, DIPPER.low, 0).y}`);
  const pot = at(m, p.smoker);
  assert.ok(flat(pot, at(m, p.handL).x, at(m, p.handL).z) < 0.4 && pot.y > 0.7 && pot.y < at(m, p.handL).y - 0.6, `and it hangs from his hand: ${pot.toArray()}`);
  for (let i = 0; i < LINKS; i++) if (there(m.model.links[0], i)) assert.ok(flat(of(m, m.model.links[0], i), pot.x, pot.z) < 0.5, `link ${i}`);
});

test('at the Smoke Censer the pot goes round over his head on its chain, and round where the ring is as it lands', () => {
  const T = { near: 9, far: 0, low: 9, high: 0, turned: 0, chain: 99, was: null };
  attack('smokecenser', (m, s) => {
    const v = at(m, m.model.parts.smoker);
    const w = Math.atan2(v.x, v.z);
    if (s > -0.7 && s < 0.7) { if (T.was != null) T.turned += Math.atan2(Math.sin(w - T.was), Math.cos(w - T.was)); T.was = w; }
    if (s < -0.6) T.near = Math.min(T.near, flat(v));
    if (s > 0.01 && s < 0.34) {
      T.far = Math.max(T.far, flat(v)); T.low = Math.min(T.low, v.y); T.high = Math.max(T.high, v.y);
      T.chain = Math.min(T.chain, Array.from({ length: LINKS }, (_, i) => i).filter((i) => there(m.model.links[0], i)).length);
    }
  });
  assert.ok(T.far > SK.smokecenser.r - 1.6 && T.far < SK.smokecenser.r, `${T.far} m out, for ${SK.smokecenser.r}`);
  assert.ok(T.low > 0.6 && T.high < 2, `at the height of a hunter: ${T.low} to ${T.high}`);
  assert.ok(T.near < 2.4 && T.turned > Math.PI * 3, `from ${T.near} m, ${T.turned} round`);
  assert.ok(T.chain > 30, `and the chain is let out after it: ${T.chain}`);
});

test('he lifts the honey and they come to it; he points it, and they go down the line and no wider', () => {
  const T = { ball: 0, high: 0, there: 0, far: 0, wide: 0, point: null };
  const { l, w } = SK.swarmsend;
  attack('swarmsend', (m, s) => {
    const h = honey(m);
    if (s < -0.2) T.high = Math.max(T.high, h.y);
    if (s > -0.26 && s < -0.17) T.ball = Math.max(T.ball, bees(m).filter((v) => v.distanceTo(h) < 1.1).length);
    if (s > 0.02 && !T.point) T.point = way(m.model.parts.hand, 0, 1, 0);
    if (s > 0.1 && s < 0.36) for (const v of bees(m)) if (v.z > 4) { T.far = Math.max(T.far, v.z); T.wide = Math.max(T.wide, Math.abs(v.x)); }
    if (s > 0.1 && s < 0.36) T.there = Math.max(T.there, bees(m).filter((v) => v.z > l * 0.6 && v.y < 2.2).length);
  });
  assert.ok(T.high > 6.4 && T.ball > BEES * 0.75, `round the honey at ${T.high} m: ${T.ball}`);
  assert.ok(T.point.z > 0.95, `he points: ${T.point.toArray()}`);
  assert.ok(T.far > l - 1.4 && T.far < l + 0.4 && T.there > BEES * 0.6, `${T.there} of them down there, ${T.far} m, for ${l}`);
  assert.ok(T.wide < w / 2 + 0.3, `${T.wide} m to the side, for ${w / 2}`);
});

test('for the Honey Mire he has the dipper in at the top of the skep, and what is on it comes down where the ring is', () => {
  const T = { dips: 9, out: null, last: null, on: 0 };
  attack('honeymire', (m, s) => {
    const { glob, skep } = m.model.parts;
    const k = 1 + s / SK.honeymire.wind;
    if (k > DIP.reach && k < DIP.out) T.dips = Math.min(T.dips, honey(m).distanceTo(at(m, skep, 0, SKEP.top, 0)));
    if (!glob.visible) return;
    if (k > DIP.up && k < DIP.thrown) T.on = Math.max(T.on, at(m, glob).distanceTo(honey(m)));
    if (s < 0) T.last = at(m, glob);
  });
  assert.ok(T.dips < 0.7, `in the skep: ${T.dips} m`);
  assert.ok(T.on < 0.1, `and it is on the dipper: ${T.on}`);
  assert.ok(flat(T.last, 0, SK.honeymire.off) < 0.7 && T.last.y < 1.2, `${T.last.toArray()} for ${SK.honeymire.off}`);
});

test('for the Rain of Stings they go up in a pillar, and come down in each of the rings and nowhere else', () => {
  const T = { up: 0, on: new Set(), stray: 0, down: 0 };
  const { n, out, r } = SK.stingrain;
  attack('stingrain', (m, s) => {
    if (s < -0.2) T.up = Math.max(T.up, bees(m).filter((v) => v.y > 6 && flat(v) < 1.6).length);
    if (s < 0.06 || s > 0.3) return;
    const low = bees(m).filter((v) => v.y < 0.6);
    T.down = Math.max(T.down, low.length);
    for (const v of low) {
      const to = Array.from({ length: n }, (_, i) => flat(v, Math.sin((i * 2 * Math.PI) / n) * out, Math.cos((i * 2 * Math.PI) / n) * out));
      const near = Math.min(...to);
      T.on.add(to.indexOf(near));
      T.stray = Math.max(T.stray, near);
    }
  });
  assert.ok(T.up > BEES * 0.7, `up: ${T.up}`);
  assert.ok(T.down > BEES * 0.8 && T.on.size === n && T.stray < r, `${T.down} down on ${T.on.size} of them, ${T.stray} m from the middle, for ${r}`);
});

test('at the Hivequake he knocks with the foot of the dipper, and comb comes up out of the ring round him, the near before the far', () => {
  const T = { high: 0, knock: 9, hands: 9, up: 0, near: 9, far: 0, tall: 0, first: 9, last: 9 };
  const { r0, r } = SK.hivequake;
  const m = attack('hivequake', (o, s) => {
    const { hand, handL } = o.model.parts;
    const foot = at(o, hand, 0, DIPPER.low, 0);
    if (s < -0.05) { T.high = Math.max(T.high, foot.y); if (s > -0.3) T.hands = Math.min(T.hands, at(o, handL, 0, -1.6, 0).distanceTo(at(o, hand, 0, 8.4, 0))); }
    if (Math.abs(s) < 0.04) T.knock = Math.min(T.knock, Math.abs(foot.y));
    const [many] = o.model.cells;
    if (!many.visible) return;
    let up = 0;
    for (let i = 0; i < CELLS; i++) {
      if (!there(many, i)) continue;
      const [v, top] = [of(o, many, i), of(o, many, i, 0, CELL, 0)];
      const d = flat(v);
      up++;
      T.near = Math.min(T.near, d); T.far = Math.max(T.far, d); T.tall = Math.max(T.tall, top.y);
      if (d < (r0 + r) / 2) T.first = Math.min(T.first, s); else T.last = Math.min(T.last, s);
      assert.ok(Math.abs(v.y) < 0.06, `it stands on the floor: ${v.y}`);
    }
    T.up = Math.max(T.up, up);
  });
  assert.ok(T.high > 0.9 && T.knock < 0.08, `lifted ${T.high}, down ${T.knock}`);
  assert.ok(T.hands < 0.35, `with both hands: ${T.hands}`);
  assert.ok(T.up > CELLS * 0.8 && T.tall > 1, `${T.up} of them, ${T.tall} m high`);
  assert.ok(T.near > r0 && T.far < r, `${T.near} to ${T.far} m, for ${r0} to ${r}`);
  assert.ok(T.first < T.last - 0.05, `${T.first}, and then ${T.last}`);
  assert.ok(m.model.cells.every((o) => !o.visible), 'and it is gone down again');
});

test('left alone he asks a bee how she is, lifts his hat to you, has a puff of his own smoker, and holds his breath till they sit', () => {
  const p = (m) => m.model.parts;
  const wave = { least: 99, most: 0 };
  for (const [n, check, least] of [
    [0, (m, u) => u > TELLS[1] && u < TELLS[2] && of(m, m.model.bees[0], 3).distanceTo(at(m, p(m).handL, -1.2, 2.2, 0)) < 0.2 && at(m, p(m).handL).distanceTo(at(m, p(m).head)) < 2, 60],
    [1, (m, u) => u > HATS[2] && u < HATS[3] && at(m, p(m).hat).distanceTo(at(m, p(m).head, ...HAT_AT)) > 0.8 && at(m, p(m).handL).distanceTo(at(m, p(m).hat)) < 1.4, 50],
    [2, (m, u) => u > PUFFS[1] && u < PUFFS[2] && at(m, p(m).smoker).distanceTo(at(m, p(m).head)) < 2, 60],
    [3, (m, u) => { if (u > BREATH[2] - 0.2 && u < BREATH[2]) wave.least = Math.min(wave.least, abroad(m)); if (u > BREATH[2] + 0.03 && u < BREATH[4]) wave.most = Math.max(wave.most, abroad(m)); return true; }, 0],
  ]) {
    const m = quill('idle');
    let seen = 0;
    run(m, until(m, n), { seen: () => { if (check(m, m.quill.into)) seen++; } });
    assert.ok(seen > least, `${n}: ${seen} frames of it`);
  }
  assert.ok(wave.least < 6 && wave.most > BEES * 0.6, `they sit down, all but ${wave.least}; and then ${wave.most} of them are up`);
});

test('the worse it goes for him, the more of them are out', () => {
  const [calm, well, ill] = [quill('idle'), quill('chase'), quill('chase', { hp: 0.4 })].map((m) => { let n = 0; run(m, 2); run(m, 2, { seen: () => { n += abroad(m) / 120; } }); return n; });
  assert.ok(calm > 8 && well > calm + 8 && ill > well + 8, `${calm}, ${well}, ${ill}`);
});

test('standing, walking and at a run nothing of him goes through the floor, and the dipper keeps out of his face', () => {
  for (const hp of [1, 0.4]) for (const [state, speed] of [['idle', 0], ['wander', 1.2], ['chase', 3.2]]) {
    const m = quill(state, { hp });
    let low = 9;
    let near = 9;
    let i = 0;
    run(m, 3, { speed, seen: () => {
      if (i++ % 3 || m.t < 0.4) return;
      low = Math.min(low, lowest(m));
      for (let y = DIPPER.low; y < DIPPER.top; y += 4) near = Math.min(near, at(m, m.model.parts.hand, 0, y, 0).distanceTo(at(m, m.model.parts.head, 0, 3, 0)));
    } });
    assert.ok(low > -0.12, `${state} at ${hp}: ${low}`);
    assert.ok(near > 0.8, `${state} at ${hp}: ${near} m from his face`);
  }
});

test('in the end he breathes out and they all go, and there is nobody in the coat; and one of them comes back to his hat', () => {
  for (const hp of [1, 0.3]) {
    const m = quill('chase', { hp });
    run(m, 1.2);
    Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [], keepBody: true });
    const { parts: p, fire, beeFire } = m.model;
    const T = { low: 9, jump: 0 };
    let u = 0;
    let was = null;
    const lit = fire.color.r;
    run(m, DONE.gone + 0.3, { seen: () => {
      u += DT;
      if (u > DONE.gone) return;
      if (Math.round(u / DT) % 4 === 0) T.low = Math.min(T.low, lowest(m));
      const now = [at(m, p.hip), at(m, p.hat), at(m, p.skep), at(m, p.smoker), at(m, p.footL), at(m, p.footR)];
      if (was) T.jump = Math.max(T.jump, ...now.map((v, i) => v.distanceTo(was[i])));
      was = now;
      if (Math.abs(u - DONE.sits - 0.4) > DT / 2) return;
      const left = Array.from({ length: BEES }, (_, i) => i).filter((i) => there(m.model.bees[0], i));
      T.left = left.length;
      T.bee = left.length && of(m, m.model.bees[0], left[0]).distanceTo(at(m, p.hat, 0, 4, 0));
      T.coat = box(p.body).max.y;
      T.hat = at(m, p.hat);
      T.skep = at(m, p.skep);
      T.light = fire.color.r;
      T.bees = beeFire.color.r;
    } });
    assert.ok(T.coat < 1.7 && T.hat.y < 2 && flat(T.hat) < 1, `the coat is ${T.coat} m high, and his hat is on it: ${T.hat.toArray()}`);
    assert.ok(T.skep.z < -1 && T.skep.y < 1.3, `the skep has fallen: ${T.skep.toArray()}`);
    assert.ok(T.left === 1 && T.bee < 0.6, `${T.left} left, ${T.bee} m from the top of his hat`);
    assert.ok(T.light < lit * 0.4 && T.bees > T.light * 2, `the comb is out ${T.light} and she is not ${T.bees}`);
    assert.ok(T.low > -0.12, `nothing through the floor: ${T.low}`);
    assert.ok(T.jump < 0.5, `and nothing jumps: ${T.jump}`);
  }
});
