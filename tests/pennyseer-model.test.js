import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, PENNYSEER_KIND } from '../src/entities/grand/pennyseer.js';
import { SEER, SEER_U as U } from '../src/entities/grand/pennyseerForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes, way } from './support/bossBody.js';

/** Madame Ninepence's cabinet, and what there is of her in it (src/entities/grand/pennyseerForm.js), and how she goes about it (src/entities/grand/pennyseer.js). */
const TYPE = 'pennyseer';
const { kit } = GRAND_KITS[TYPE];
const SK = kit.skills;
const { boss, run, attack, habit, dies, at, low } = bossBody(TYPE, SK, U, PENNYSEER_KIND);
const parts = (m) => m.model.parts;
const claws = (m) => parts(m).claws.map((o) => low(m, o));
/** How far from the middle of the ball the nearest of her finger ends is, in units. */
const near = (m) => { const b = at(m, parts(m).ball); return Math.min(...parts(m).hands.flatMap((h) => [-1.7, 0, 1.7].map((z) => at(m, h, 0, -3.9, z).distanceTo(b)))) / (U * m.baseScale); };
/** How far out of the glass the furthest of her is, in units. */
const out = (m) => Math.max(...parts(m).hands.flatMap((h) => [[0, 0, 0], [0, -3.6, 0]].map((q) => { const v = parts(m).body.worldToLocal(h.localToWorld(h.position.clone().set(...q).multiplyScalar(U))).divideScalar(U); return Math.max(Math.abs(v.x) - SEER.glass.x, v.z - SEER.glass.z, v.y + SEER.box[1] - SEER.glass.hi); })));

test('it is a cabinet on four claws, and there is a lady in it as far down as the table', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  assert.ok(p.legs.length === 4 && p.claws.length === 4 && p.hands.length === 2 && p.lights.length === 3 && bright(p.fire) > 0.7);
  assert.ok(box(root).max.y > 2.5, 'as tall as two hunters');
  const [lady, glass] = [box(p.bust), box(p.body.children[0])];
  assert.ok(lady.min.x > glass.min.x && lady.max.x < glass.max.x && lady.max.y < glass.max.y && lady.min.y > glass.min.y, 'all of her is inside');
});

test('whatever it does its claws are on the floor and the cabinet is off it; her hands stay behind the glass, and never quite touch the ball', () => {
  const worst = { claws: [9], base: [9], ball: [9], glass: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  let frame = 0;
  const see = (m, what) => {
    if (frame++ % 3) return;
    least('claws', Math.min(...claws(m)), what);
    least('base', low(m, parts(m).body.children[0]), what);
    least('ball', near(m), what);
    least('glass', -out(m), what);
  };
  for (const [speed, spin] of [[0, 0], [1.4, 0], [2.8, 0], [0, 1.2]]) for (const state of ['idle', 'chase']) run(boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
  for (const name in SK) attack(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`));
  for (let n = 0; n < 3; n++) habit(boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`));
  assert.ok(worst.claws[0] > -0.16, `a claw: ${worst.claws}`);
  assert.ok(worst.base[0] > 0.1, `the foot of the cabinet: ${worst.base}`);
  assert.ok(worst.ball[0] > 3.1, `a finger, from the middle of the ball: ${worst.ball}`);
  assert.ok(worst.glass[0] > -0.2, `a hand, in from the glass: ${worst.glass}`);
});

test('each of the five does what the marks say it will', () => {
  const saw = {};
  for (const name in SK) attack(name, (m, s) => { (saw[name] ||= []).push({ s, claws: parts(m).claws.map((o) => at(m, o)), low: claws(m), face: way(parts(m).body, 0, 0, 1), base: low(m, parts(m).body.children[0]), lit: bright(parts(m).fire), sign: way(parts(m).sign, 0, 1, 0).y, ball: at(m, parts(m).ball), fan: parts(m).fan.visible, stage: [...(m.stage?.things || [])].filter(([, t]) => t.o.visible).map(([, t]) => t.o.position.clone().sub(m.obj.position)) }); });
  const when = (name, a, b) => saw[name].filter((o) => o.s >= a && o.s <= b);
  const waltz = when('clawwaltz', 0.04, 0.5);
  assert.ok(waltz.every((o) => o.low[0] < 0.15 && Math.hypot(o.claws[0].x, o.claws[0].z) < 0.3 && o.low.slice(1).every((v) => v > 0.2)), 'up on the one foot');
  assert.ok(waltz.some((o) => o.face.z < -0.8) && waltz.some((o) => o.face.z > 0.8) && when('clawwaltz', 1.2, 1.5).every((o) => o.face.z > 0.95), 'right round, and back to you');
  assert.ok(when('cutthedeck', -0.6, -0.1).every((o) => o.fan) && when('cutthedeck', 0.05, 0.9).every((o) => !o.fan), 'she has them, and then you have');
  const half = Math.max(...kit.lines('cutthedeck', 0).map(Math.abs)) + SK.cutthedeck.w / SK.cutthedeck.l;
  const flies = when('cutthedeck', 0.3, 0.6).flatMap((o) => o.stage);
  assert.ok(flies.length > 20 && flies.every((v) => Math.hypot(v.x, v.z) < SK.cutthedeck.l && Math.abs(Math.atan2(v.x, v.z)) < half + 0.05), 'no further than the fan');
  assert.ok(Math.max(...when('coinstorm', 0, 0.16).map((o) => Math.min(...o.low))) > 0.3, 'it jumps');
  const pays = when('coinstorm', 0.1, 0.4).at(-1).stage;
  kit.spots('coinstorm', 0, 0, 0).forEach((q, i) => assert.ok(pays.some((v) => Math.hypot(v.x - q.x, v.z - q.z) < 0.4), `a penny on mark ${i}`));
  assert.ok(when('outoforder', -0.3, -0.05).every((o) => o.lit < 0.15 && o.sign < -0.9) && when('outoforder', 0.05, 0.3).every((o) => o.lit > 1.2), 'dark, and the sign says so; and then it is not');
  assert.ok(when('crystalgaze', -0.3, -0.05).every((o) => o.ball.y < when('crystalgaze', 0.1, 0.2)[0].ball.y - 0.2), 'she goes down to it, and it comes up');
});

test('at the end its legs go and the lights go out, and she does touch the ball; and there is a card', () => {
  const m = boss('chase');
  let [touched, lit] = [9, 0];
  dies(m, DONE.gone - 0.2, (_, u) => { if (u > DONE.touch[1] && u < DONE.dark[0]) { touched = Math.min(touched, near(m)); lit = Math.max(lit, bright(parts(m).orb)); } });
  const p = parts(m);
  assert.ok(touched < 3.7 && lit > 1, `her hand is ${touched.toFixed(2)} from the middle of it`);
  assert.ok(Math.abs(low(m, p.body.children[0])) < 0.12, `it stands ${low(m, p.body.children[0]).toFixed(2)} m up`);
  assert.ok(Math.min(...claws(m)) > -0.2, `its claws: ${claws(m)}`);
  assert.ok(bright(p.fire) < 0.1 && bright(p.orb) < 0.1 && p.lights.every((o) => !o.visible) && way(p.sign, 0, 1, 0).y < -0.9 && p.card.visible);
});
