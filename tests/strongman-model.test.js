import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BOLO_KIND, DONE, SHOTS, TOSS, shotAt } from '../src/entities/grand/strongman.js';
import { BAR, BOLO_U as U } from '../src/entities/grand/strongmanForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { V, bossBody, box, meshes, way } from './support/bossBody.js';

/** The Great Bolo's body (src/entities/grand/strongmanForm.js) and how he goes about it (src/entities/grand/strongman.js). */
const TYPE = 'strongman';
const SK = GRAND_KITS[TYPE].kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, BOLO_KIND);
const parts = (m) => m.model.parts;
const bar = (m) => at(m, parts(m).pole);
/** How far a fist of his is off the bar, in units. */
const off = (m, k) => { const q = parts(m).pole.worldToLocal(parts(m)[`hand${k}`].getWorldPosition(V())).divideScalar(U); return Math.hypot(q.x, q.z); };
/** When he has let go of it, and means to. */
const LOOSE = { barbelldrop: [-0.2, 1], cannonballs: [-1.25, 0.66], deadlift: [-0.16, 1.12] };

test('he is wide and his legs are short, with a moustache in two halves and a bar as long as he is high', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['pole', 'tacheL', 'tacheR']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(p.body).union(box(p.head));
  assert.ok(p.hip.position.y < all.max.y * 0.42, 'on short legs');
  assert.ok((BAR.at + BAR.r) * 2 * U > all.max.y, 'the bar');
});

test('whatever he does one hand or both are on it until he lets go, and nothing of his goes into the floor', () => {
  const worst = { hand: [0], bar: [9], feet: [9] };
  const see = (m, what, held = true) => {
    if (held && off(m, 'R') > worst.hand[0]) worst.hand = [off(m, 'R'), what];
    for (const [k, v] of [['bar', low(m, parts(m).pole)], ['feet', Math.min(low(m, parts(m).footL), low(m, parts(m).footR))]]) if (v < worst[k][0]) worst[k] = [v, what];
  };
  for (const [speed, spin] of [[0, 0], [1.3, 0], [3, 0], [0, 1.6]]) for (const state of ['idle', 'chase']) run(boss(state), 1.6, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, !LOOSE[name] || s < LOOSE[name][0] || s > LOOSE[name][1]), { lunge: SK[name].lunge || 0 });
  for (let n = 0; n < BOLO_KIND.habits.length; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, n !== 2));
  assert.ok(worst.hand[0] < 1.5, `his hand: ${worst.hand}`);
  assert.ok(worst.bar[0] > -0.1, `the bar: ${worst.bar}`);
  assert.ok(worst.feet[0] > -0.16, `his feet: ${worst.feet}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, bar: bar(m), low: low(m, parts(m).pole), along: way(parts(m).pole, 0, 1, 0), hip: at(m, parts(m).hip), head: at(m, parts(m).head) }); }, { lunge: SK[name].lunge || 0 });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const d = SK.barbelldrop;
  assert.ok(when('barbelldrop', -0.34, -0.22).every((o) => o.bar.y > 4), 'up over his head');
  assert.ok(when('barbelldrop', 0.05, 0.3).every((o) => Math.hypot(o.bar.x, o.bar.z - d.off) < d.r && o.low < 0.5), 'and down inside the mark');
  let [round, was] = [0, null];
  for (const o of when('giantswing', -0.3, 0.9)) { const a = Math.atan2(o.along.x, o.along.z); if (was !== null) round += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a; }
  assert.ok(Math.abs(round) > 4 * Math.PI - 0.5, `${round.toFixed(1)} radians round`);
  assert.ok(Math.max(...when('giantswing', -0.1, 0.7).map((o) => Math.hypot(o.bar.x, o.bar.z) + BAR.at * U * 1.95)) < SK.giantswing.r, 'inside the circle');
  const tops = Array.from({ length: SHOTS }, (_, i) => shotAt(i, TOSS.up + 0.06));
  assert.equal(tops.length, SK.cannonballs.n ?? 6);
  assert.ok(when('bullcharge', 0.06, 0.45).every((o) => o.bar.z > 1.8 && o.head.z > o.hip.z + 0.9), 'head down, and the bar before him');
  assert.ok(Math.min(...when('deadlift', -0.95, -0.8).map((o) => o.bar.y)) < 1 && Math.max(...when('deadlift', -0.24, -0.15).map((o) => o.bar.y)) > 4.2, 'off the floor and up');
  assert.ok(when('deadlift', 0.3, 0.5).every((o) => o.low < 0.12 && o.low > -0.1), 'and let go');
});

test('struck down he puts it behind him and sits on it', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.2, () => {});
  const [hip, b] = [at(m, parts(m).hip), bar(m)];
  assert.ok(Math.abs(way(parts(m).pole, 0, 1, 0).y) < 0.06 && Math.abs(low(m, parts(m).pole)) < 0.1, `${low(m, parts(m).pole)}`);
  assert.ok(Math.abs(hip.z - b.z) < 0.5 && hip.y > b.y && hip.y < b.y + 1, `he is at ${hip.y.toFixed(2)}, and it is at ${b.y.toFixed(2)}`);
});
