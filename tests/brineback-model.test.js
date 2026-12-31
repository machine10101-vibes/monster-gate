import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { BRINE_KIND, DONE } from '../src/entities/grand/brineback.js';
import { BRINE, BRINE_U as U } from '../src/entities/grand/brinebackForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes } from './support/bossBody.js';

/** Brineback's body (src/entities/grand/brinebackForm.js) and how he goes about it (src/entities/grand/brineback.js). */
const TYPE = 'brineback';
const { skills: SK } = GRAND_KITS[TYPE].kit;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, BRINE_KIND);
const parts = (m) => m.model.parts;
const tusk = (m) => at(m, parts(m).head, -3.4, BRINE.tusk - BRINE.head[1], 32 - BRINE.head[2]);
const toe = (m, i = 0) => at(m, parts(m).flukes[i], (i ? -1 : 1) * 6, 0, -14);

test('he is a bull walrus: two flippers to stand on, two behind, one tusk and a half, and a rope he never got out of', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(p.hands.length === 2 && p.flukes.length === 2 && p.floes.length === 2 && p.rope.length === 5);
  const all = box(root);
  assert.ok(all.max.y > 2.1 && all.max.z - all.min.z > 3.6, 'as big as he should be');
  assert.ok(BRINE.stump - BRINE.tusk > 8, 'the one is shorter than the other');
});

test('whatever he does he lies on the floor and not in it, and his tusks are out of it but when he means it', () => {
  const worst = { body: [9], hands: [9], tusk: [9], up: [0] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  let frame = 0;
  const see = (m, what, name, s) => {
    if (frame++ % 4) return;
    const p = parts(m);
    const lies = Math.min(low(m, p.rump.children[0]), low(m, p.body.children[0]));
    least('body', lies, what);
    if (lies > worst.up[0]) worst.up = [lies, what];
    least('hands', Math.min(...p.hands.map((o) => low(m, o))), what);
    if (!(name === 'tuskfall' && s > -0.12 && s < 0.6)) least('tusk', tusk(m).y, what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [2.7, 0], [0, 1.2]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s));
  for (let n = 0; n < 4; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.body[0] > -0.32, `he is in it: ${worst.body}`);
  assert.ok(worst.up[0] < 0.32, `he is off it: ${worst.up}`);
  assert.ok(worst.hands[0] > -0.2, `his flippers: ${worst.hands}`);
  assert.ok(worst.tusk[0] > 0.1, `his tusk: ${worst.tusk}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, tusk: tusk(m), toe: toe(m), hand: at(m, parts(m).hands[0]), head: at(m, parts(m).head), stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position)) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const most = (list, f) => Math.max(...list.map(f));
  const least = (list, f) => Math.min(...list.map(f));
  const { off, r } = SK.tuskfall;
  assert.ok(most(when('tuskfall', -0.4, -0.1), (o) => o.tusk.y) > 3, 'his tusks go up');
  assert.ok(when('tuskfall', 0, 0.12).some((o) => o.tusk.y < 0.5 && Math.abs(o.tusk.z - off) < r), `and down into the mark: ${when('tuskfall', 0.04, 0.06)[0].tusk.toArray().map((v) => v.toFixed(2))}`);
  assert.ok(least(when('bellyslide', 0.05, 0.45), (o) => o.hand.z) < 0.2, 'his flippers are back along his sides');
  assert.ok(most(when('icecrack', -0.4, -0.1), (o) => o.hand.y) > 1 && most(when('icecrack', -0.4, -0.1), (o) => o.head.y) > 3.6, 'all the front of him is up');
  const ring = when('icecrack', 0.3, 0.32)[0].stage.map((v) => Math.hypot(v.x, v.z));
  assert.ok(ring.length === 20 && ring.every((d) => d > SK.icecrack.r0 && d < SK.icecrack.r), 'it is the ring that breaks');
  const blows = when('brinespray', 0, 0.45).map((o) => Math.atan2(o.tusk.x - o.head.x, o.tusk.z - o.head.z));
  assert.ok(Math.max(...blows) - Math.min(...blows) > 0.5, 'from the one side to the other');
  assert.ok(most(when('flukeslap', -0.3, -0.05), (o) => o.toe.y) > 2 && least(when('flukeslap', 0, 0.1), (o) => o.toe.y) < 0.5, 'the back of him goes up, and comes down');
  assert.ok(Math.abs(least(when('flukeslap', 0, 0.1), (o) => o.toe.z) - SK.flukeslap.off) < SK.flukeslap.r);
});

test('struck down he goes over on his side with his head on the floor, and the ice slides off him', () => {
  const m = boss('chase');
  dies(m, DONE.gone - 0.2, () => {});
  const p = parts(m);
  assert.ok(Math.abs(p.body.rotation.z) > 0.5, 'over');
  assert.ok(low(m, p.head) < 0.35 && low(m, p.head) > -0.3, `his head is ${low(m, p.head).toFixed(2)} m up`);
  assert.ok(low(m, p.loin) < 0.35, `his tail is ${low(m, p.loin).toFixed(2)} m up`);
  for (const o of p.floes) assert.ok(low(m, o) < 0.2 && low(m, o) > -0.6, `the ice is ${low(m, o).toFixed(2)} m up`);
  assert.ok(bright(parts(m).fire) < 0.1);
});
