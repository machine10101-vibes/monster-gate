import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { ALDRIC_KIND, BEADS, DONE, HEART, HONOURS, MOVES, OFFERS } from '../src/entities/grand/aldric.js';
import { ALDRIC_U as U, SWORD } from '../src/entities/grand/aldricForm.js';
import { JOINT_TYPES } from '../src/entities/limbJoints.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Ser Aldric Vane, the Bleeding Knight's body (src/entities/grand/aldricForm.js) and how he goes about it (src/entities/grand/aldric.js). */
const TYPE = 'bleedingknight';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, ALDRIC_KIND);
const parts = (m) => m.model.parts;
const paces = [[0, 0], [1.3, 0], [3.2, 0], [0, 1.6]];
const face = (m) => at(m, parts(m).head, 0, 4.6, 4);
/** How far a fist is off the sword, and how far up that: on the one half of it or the other. */
const onSword = (m, k, half = 'pole') => { const p = parts(m); const q = p[half].worldToLocal(p[`hand${k}`].getWorldPosition(V())).divideScalar(U); return { off: Math.hypot(q.x, q.z), up: q.y + (half === 'tip' ? SWORD.breaks : 0) }; };
/** How far the end of the one half is from the beginning of the other, in units. */
const gap = (m) => at(m, parts(m).pole, 0, SWORD.breaks, 0).distanceTo(at(m, parts(m).tip)) / ((m.baseScale || 1) * U);
/** All that he can be about but dying: `see(m, what, attack, s)`. */
function always(see) {
  for (const [speed, spin] of paces) for (const state of ['idle', 'chase']) run(boss(state), 2.5, { speed, spin, seen: (m, t) => see(m, `${state} at ${speed}, ${spin}: ${t.toFixed(2)}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, u));
}

test('he is a knight in silver plate with a red plume, a cloak to the floor and a rose at his heart, and his sword is as long as he is to the chin', () => {
  const model = MONSTER_BUILDERS[TYPE]();
  const { root, parts: p } = model;
  root.updateMatrixWorld(true);
  assert.ok(!JOINT_TYPES.includes(TYPE), 'he has his own limbs');
  assert.ok(meshes(root).length < 60, `${meshes(root).length} meshes`);
  for (const k of ['pole', 'tip', 'visor', 'plume', 'lids', 'cape', 'rose', 'white', 'cord', 'capL', 'capR', 'tasL', 'tasR', 'skirts', 'tail']) assert.ok(p[k], k);
  const [helm, cape, plume] = [p.head, p.cape, p.plume].map(box);
  assert.ok((SWORD.point - SWORD.pommel) * U > helm.min.y * 1.1, 'a great sword');
  assert.ok(cape.min.y < 0.5 && cape.min.z < -0.3, `his cloak is behind him, to ${cape.min.y.toFixed(2)}`);
  assert.ok(plume.max.y > helm.max.y - 0.7);
  assert.ok(p.rose.visible && !p.white.visible && !p.lids.visible);
  assert.equal(p.visor.rotation.x, 0);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
});

test('his right hand has the hilt of it whatever he does, and his left one is on it whenever it is to be', () => {
  const worst = { R: [0], L: [0] };
  always((m, what, name, s) => {
    const { two } = m.fighting.sp;
    const apart = gap(m) > 0.3;
    for (const k of two > 0.98 ? ['R', 'L'] : ['R']) { const { off } = onSword(m, k, k === 'L' && (apart || (name === 'brokenoath' && s > -0.02 && s < 0.8)) ? 'tip' : 'pole'); if (off > worst[k][0]) worst[k] = [off, what]; }
  });
  assert.ok(worst.R[0] < 1, `his right one is ${worst.R} units from it`);
  assert.ok(worst.L[0] < 1.6, `his left one is ${worst.L} units from it`);
});

test('it goes neither through him nor through the floor, but for the once', () => {
  const worst = { head: [9], trunk: [9], legs: [9], floor: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what, name, s) => {
    const p = parts(m);
    for (let y = SWORD.pommel; y <= SWORD.point; y += 2) for (const z of y > SWORD.guard ? [-SWORD.half, 0, SWORD.half] : [0]) {
      const half = y > SWORD.breaks ? 'tip' : 'pole';
      const v = p[half].localToWorld(V(0, y - (half === 'tip' ? SWORD.breaks : 0), z).multiplyScalar(U));
      const from = (g) => g.worldToLocal(v.clone()).divideScalar(U);
      const say = (q) => `${what} ${y} ${q.toArray().map((c) => c.toFixed(1))}`;
      const h = from(p.head);
      least('head', Math.hypot(h.x / 5.6, (h.y - 5.4) / 7.4, h.z / 6), say(h));
      const q = from(p.body);
      least('trunk', q.y < -3 || q.y > 13 ? 9 : Math.hypot(q.x / 7.6, q.z / 6), say(q));
      for (const k of ['L', 'R']) { const t = from(p[`leg${k}`]); least('legs', t.y > 0 || t.y < -12 ? 9 : Math.hypot(t.x / 3.4, t.z / 3.6), say(t)); }
      if (!(name === 'bleedground' && s > -0.14 && s < 1)) least('floor', v.y - m.obj.position.y, `${what} ${y}`);
    }
  });
  assert.ok(worst.head[0] > 0.95, `in his helm: ${worst.head}`);
  assert.ok(worst.trunk[0] > 0.98, `in his chest: ${worst.trunk}`);
  assert.ok(worst.legs[0] > 0.8, `in his thigh: ${worst.legs}`);
  assert.ok(worst.floor[0] > -0.06, `in the floor: ${worst.floor}`);
});

const point = (m) => at(m, parts(m).tip, 0, SWORD.point - SWORD.breaks, 0);
const seam = (m) => at(m, parts(m).pole, 0, SWORD.breaks, 0);
/** What an attack has in the hall: its name, and where. */
const things = (m, name) => [...(m.stage?.things || [])].filter(([k, t]) => k.startsWith(name) && t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position));

test('the red cleave goes back behind his right shoulder and comes round level, at the height of a belt', () => {
  const seen = {};
  attack('redcleave', (m, s) => { seen[s.toFixed(2)] = { p: point(m), way: way(parts(m).pole, 0, 1, 0) }; });
  assert.ok(seen['-0.20'].p.x > 1.6 && seen['-0.20'].p.z < 0, `behind him: ${seen['-0.20'].p.toArray().map((v) => v.toFixed(1))}`);
  assert.ok(seen['0.00'].p.z > 3 && Math.abs(seen['0.00'].way.y) < 0.15, `through whoever it is: ${seen['0.00'].p.z.toFixed(1)}, ${seen['0.00'].way.y.toFixed(2)}`);
  assert.ok(seen['0.15'].p.x < -2, `and round: ${seen['0.15'].p.x.toFixed(1)}`);
});

test('at the tilt it is level under his arm and looks where he goes, and the end of the run is the thrust', () => {
  const [ways, far] = [[], {}];
  attack('tilt', (m, s) => {
    if (s > -0.4 && s < 0.7) ways.push(way(parts(m).pole, 0, 1, 0));
    if (s > 0 && s < 0.38) assert.ok(at(m, parts(m).handL).z > at(m, parts(m).body, 0, 8, 0).z + 0.3, `his other arm is before him at ${s.toFixed(2)}`);
    far[s.toFixed(2)] = point(m).z;
  }, { lunge: SK.tilt.lunge });
  for (const v of ways) assert.ok(v.z > 0.9 && Math.abs(v.y) < 0.24, `${v.toArray().map((c) => c.toFixed(2))}`);
  assert.ok(far['0.60'] > far['0.30'] + 0.5, `it goes home: ${far['0.30'].toFixed(2)} to ${far['0.60'].toFixed(2)}`);
});

test('it goes into the floor and he goes down behind it; and where the floor bleeds there are briars, each with a rose, till he has it out', () => {
  const [knee, deep, most] = [[], [], { pool: 0, briars: 0 }];
  let after = 0;
  attack('bleedground', (m, s) => {
    if (s < -0.16) assert.ok(point(m).y > 0.1, `the point is off the floor at ${s.toFixed(2)}`);
    if (s > 0.02 && s < 0.7) { deep.push(point(m).y); knee.push(low(m, parts(m).kneeR)); }
    for (const k in most) { const n = things(m, k).length; most[k] = Math.max(most[k], n); if (k === 'briars' && s < 0) assert.equal(n, 0, 'not before'); }
    if (s > 1.2) after = Math.max(after, things(m, '').length);
  });
  assert.ok(Math.max(...deep) < -1.2 && Math.min(...deep) > -2, `it is ${Math.max(...deep).toFixed(2)} m in`);
  assert.ok(Math.max(...knee.slice(8)) < 0.16, `on his knee: ${Math.max(...knee.slice(8)).toFixed(2)}`);
  assert.deepEqual(most, { pool: 6, briars: 6 });
  assert.equal(after, 0, 'and then there is nothing there');
});

test('he breaks his oath over his knee: there are two of it, one in either hand; and it draws itself together', () => {
  const gaps = [];
  attack('brokenoath', (m, s) => {
    gaps.push([s, gap(m)]);
    if (Math.abs(s) < 0.009) {
      const knee = at(m, parts(m).kneeL, 0, 0, 3);
      assert.ok(seam(m).distanceTo(knee) < 0.75, `it is ${seam(m).distanceTo(knee).toFixed(2)} m from his knee`);
      assert.ok(low(m, parts(m).footL) > 0.3, 'and that is up');
    }
  });
  const during = (a, b) => gaps.filter(([s]) => s > a && s < b).map(([, v]) => v);
  assert.ok(Math.max(...during(-2, -0.02)) < 0.01 && Math.max(...during(0.8, 3)) < 0.01, 'whole before, and whole after');
  assert.ok(Math.min(...during(0.2, 0.38)) > 16, `apart: ${Math.min(...during(0.2, 0.38)).toFixed(1)} units`);
});

test('three cuts, and what each leaves hangs in the air; and all three go down their lines as the last lands', () => {
  const n = {};
  let far = 0;
  attack('crescent', (m, s) => {
    const all = things(m, 'cut');
    n[s.toFixed(2)] = all.length;
    if (s < -0.04) for (const v of all) assert.ok(Math.hypot(v.x, v.z) < 3 && v.y > 1.8, `it hangs: ${v.toArray().map((c) => c.toFixed(1))}`);
    if (all.length) far = Math.max(far, ...all.map((v) => Math.hypot(v.x, v.z)));
  });
  assert.deepEqual([n['-0.60'], n['-0.40'], n['-0.15'], n['0.05'], n['0.60']], [0, 1, 2, 3, 0]);
  assert.ok(far > SK.crescent.l - 1.5, `${far.toFixed(1)} m out`);
});

test('left alone he offers his sword up on his knee; prays along his cord; feels for his rose; and does the honours', () => {
  const [offered, prayed, felt, saw, did] = [[], [], [], [], []];
  habit(boss('idle'), 0, (m, u) => {
    if (u < OFFERS.out[1] || u > OFFERS.out[2]) return;
    offered.push(low(m, parts(m).kneeR));
    assert.ok(Math.abs(way(parts(m).pole, 0, 1, 0).y) < 0.05 && Math.abs(way(parts(m).pole, 0, 0, 1).y) < 0.2, 'it lies flat');
    assert.ok(seam(m).z > at(m, parts(m).body, 0, 8, 0).z + 0.6, 'before him');
    assert.ok(way(parts(m).head, 0, 0, 1).y < -0.4, 'and he does not look at it');
  });
  assert.ok(Math.max(...offered) < 0.16, `on his knee: ${Math.max(...offered).toFixed(2)}`);
  habit(boss('idle'), 1, (m, u) => { if (u > BEADS.first && u < BEADS.down[0]) prayed.push(m.vigil.bead, at(m, parts(m).handL).distanceTo(face(m))); });
  assert.ok(Math.max(...prayed.filter((_, i) => i % 2 === 0)) > BEADS.n - 1.01 && Math.max(...prayed.filter((_, i) => i % 2)) < 1.15, `${Math.max(...prayed.filter((_, i) => i % 2)).toFixed(2)} m from his face`);
  habit(boss('idle'), 2, (m, u) => {
    const hand = at(m, parts(m).handL);
    if (u > HEART.to[1] + 0.03 && u < HEART.looks[0]) felt.push(hand.distanceTo(at(m, parts(m).rose, 0, 0, 1)));
    if (u > HEART.looks[1] && u < HEART.down[0]) saw.push(hand.clone().sub(face(m)).normalize().dot(way(parts(m).head, 0, 0, 1)));
  });
  assert.ok(Math.max(...felt) < 0.45, `his hand is ${Math.max(...felt).toFixed(2)} m from it`);
  assert.ok(Math.min(...saw) > 0.75, `and then before his eyes: ${Math.min(...saw).toFixed(2)}`);
  habit(boss('idle'), 3, (m, u) => { if (u > HONOURS.up[1] + 0.05 && u < HONOURS.bows[0]) did.push(way(parts(m).pole, 0, 1, 0).y, 1 - Math.abs(point(m).x)); });
  assert.ok(Math.min(...did) > 0.6, `upright, and before him: ${Math.min(...did).toFixed(2)}`);
});

test('there is a red print where he has set his foot down, and it goes again', () => {
  const prints = (m) => { const o = parts(m).prints[0]; const M = new THREE.Matrix4(); let n = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (M.getMaxScaleOnAxis() > 0.3) { n++; assert.ok(Math.abs(M.elements[13] - m.y) < 0.06, 'on the floor'); } } return n; };
  const m = run(boss('chase'), 1);
  m.model.settle?.(m, 1 / 60);
  run(m, 5, { speed: 1.3, seen: (q) => q.model.settle?.(q, 1 / 60) });
  assert.ok(prints(m) >= 5, `${prints(m)} of them`);
  m.applyServerAnimState('idle');
  run(m, 12, { seen: (q) => q.model.settle?.(q, 1 / 60) });
  assert.ok(prints(m) <= 2, `${prints(m)} of them are still there`);
});

test('dead, he stands it on its point and goes down to it, puts up his visor, and it stops: his rose is white', () => {
  const m = run(boss('chase'), 1);
  const lit = [];
  dies(m, DONE.gone - 0.05, (q, u) => {
    const p = parts(q);
    lit.push([u, bright(q.model.fire)]);
    if (u > DONE.plants[1] + 0.12) assert.ok(way(p.pole, 0, 1, 0).y < -0.97, `it stands at ${u.toFixed(2)}: ${way(p.pole, 0, 1, 0).y.toFixed(2)}`);
    if (u > DONE.kneels[1] + 0.1) assert.ok(point(q).y < -0.8, `in the floor: ${point(q).y.toFixed(2)}`);
    if (u > DONE.kneels[1] + 0.25) assert.ok(low(q, p.kneeR) < 0.16, `on his knee at ${u.toFixed(2)}: ${low(q, p.kneeR).toFixed(2)}`);
    if (u > 0.7) assert.ok(onSword(q, 'R').off < 1, `his hand is on it at ${u.toFixed(2)}`);
    if (u > DONE.goes[1] && u < DONE.opens[1]) assert.ok(at(q, p.handL).distanceTo(at(q, p.visor, -3.2, -2.6, 5.4)) < 0.5, `and the other at his visor at ${u.toFixed(2)}`);
  });
  const p = parts(m);
  assert.ok(p.visor.rotation.x < -1.1, 'it is up');
  assert.ok(p.white.visible && !p.rose.visible && p.lids.visible);
  assert.ok(lit[0][1] > 0.6 && lit.at(-1)[1] < 0.15, 'and what was lit of him is out');
  assert.ok(onSword(m, 'L').off < 1.2, 'both his hands are on it');
  assert.ok(way(p.head, 0, 0, 1).y < -0.3, 'his head is down');
});
